import crypto from "crypto";
import { NextResponse } from "next/server";
import { RATE_LIMITS } from "@/constants";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";

type LimitName = keyof typeof RATE_LIMITS;

/**
 * The stored key: a keyed hash, so the table holds no IP addresses or emails
 * and they can't be recovered by hashing guesses.
 */
function keyFor(name: LimitName, id: string): string {
  return crypto
    .createHmac("sha256", process.env.AUTH_SECRET ?? "")
    .update(`${name}:${id}`)
    .digest("hex");
}

/** "about 5 minutes", "about 2 hours". */
function waitText(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const [amount, unit] = minutes < 60 ? [minutes, "minute"] : [Math.ceil(minutes / 60), "hour"];
  return `about ${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

/**
 * Count a request by `id` toward the limit `name`, and return the 429 to answer
 * with once it is over, or null while it is allowed. Counts live in Postgres
 * because serverless instances share no memory; one statement does the check
 * and the count, so requests at the same moment can't slip past.
 *
 * If the count can't be read the request is let through: a broken limiter
 * shouldn't lock everyone out.
 */
export async function rateLimit(name: LimitName, id: string): Promise<NextResponse | null> {
  const { max, windowSeconds, message } = RATE_LIMITS[name];
  try {
    const [row] = await prisma.$queryRaw<{ count: number; retryAfter: number }[]>`
      INSERT INTO "RateLimit" AS r ("key", "count", "expiresAt")
      VALUES (
        ${keyFor(name, id)}, 1,
        (now() AT TIME ZONE 'UTC') + ${windowSeconds}::int * interval '1 second'
      )
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN r."expiresAt" <= (now() AT TIME ZONE 'UTC') THEN 1 ELSE r."count" + 1 END,
        "expiresAt" = CASE WHEN r."expiresAt" <= (now() AT TIME ZONE 'UTC') THEN EXCLUDED."expiresAt" ELSE r."expiresAt" END
      RETURNING "count", ceil(extract(epoch FROM "expiresAt" - (now() AT TIME ZONE 'UTC')))::int AS "retryAfter"`;

    // A new window is the moment to clear out finished ones.
    if (row.count === 1) {
      await prisma.rateLimit.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    }
    if (row.count <= max) return null;
    // Only the first request over it, so abuse sends one alert and not thousands.
    if (name === "AI_TOTAL" && row.count === max + 1) {
      reportError(new Error(`All users together reached ${max} AI requests in a day`), "ai-limit");
    }

    return NextResponse.json(
      { error: `${message} Try again in ${waitText(row.retryAfter)}.` },
      { status: 429, headers: { "Retry-After": String(row.retryAfter) } },
    );
  } catch (err) {
    console.error("[rate-limit]", err);
    reportError(err, "rate-limit");
    return null;
  }
}

/** Give back a counted request that got the user nothing, e.g. when the AI was down. */
export async function refundRateLimit(name: LimitName, id: string): Promise<void> {
  try {
    await prisma.rateLimit.updateMany({
      where: { key: keyFor(name, id), count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    });
  } catch (err) {
    console.error("[rate-limit]", err);
    reportError(err, "rate-limit");
  }
}

/** The one id the limit for all users together is counted under. */
const EVERYONE = "everyone";

/**
 * Count an AI request toward the user's own limit and the one all users share.
 * A request the user's own limit refuses never counts toward the shared one,
 * so one user can't use it up by retrying.
 */
export async function limitAi(userId: string): Promise<NextResponse | null> {
  const own = await rateLimit("AI", userId);
  if (own) return own;
  const shared = await rateLimit("AI_TOTAL", EVERYONE);
  if (shared) await refundRateLimit("AI", userId);
  return shared;
}

/** Give back an AI request to both limits. */
export async function refundAi(userId: string): Promise<void> {
  await Promise.all([refundRateLimit("AI", userId), refundRateLimit("AI_TOTAL", EVERYONE)]);
}

/**
 * The client's address, from headers Vercel sets itself and clients can't
 * forge there. An IPv6 user holds a whole /64 network, so only that part counts.
 */
export function clientIp(req: Request): string {
  const ip =
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const groups = ip.split("::")[0].split(":").filter(Boolean);
  while (groups.length < 4) groups.push("0");
  return groups.slice(0, 4).join(":");
}
