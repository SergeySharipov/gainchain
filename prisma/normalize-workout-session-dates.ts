import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import path from "path";

config({ path: path.join(__dirname, "..", ".env.local") });
config({ path: path.join(__dirname, "..", ".env") });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

function utcDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toUtcMidnight(date: Date): Date {
  return new Date(`${utcDayKey(date)}T00:00:00.000Z`);
}

async function main() {
  const sessions = await prisma.workoutSession.findMany({
    select: {
      id: true,
      userId: true,
      date: true,
    },
    orderBy: [{ userId: "asc" }, { date: "asc" }],
  });

  const sessionsByUserAndDay = new Map<string, { id: string; date: Date }[]>();

  for (const session of sessions) {
    const key = `${session.userId}:${utcDayKey(session.date)}`;
    const grouped = sessionsByUserAndDay.get(key) ?? [];
    grouped.push({ id: session.id, date: session.date });
    sessionsByUserAndDay.set(key, grouped);
  }

  const duplicateDayKeys = new Set(
    Array.from(sessionsByUserAndDay.entries())
      .filter(([, grouped]) => grouped.length > 1)
      .map(([key]) => key),
  );

  let updated = 0;
  let alreadyNormalized = 0;
  let skippedDuplicates = 0;

  for (const session of sessions) {
    const normalizedDate = toUtcMidnight(session.date);

    if (session.date.getTime() === normalizedDate.getTime()) {
      alreadyNormalized++;
      continue;
    }

    const dayKey = `${session.userId}:${utcDayKey(session.date)}`;
    if (duplicateDayKeys.has(dayKey)) {
      skippedDuplicates++;
      console.log(
        `Skipped ${session.id} (${session.userId}) on ${utcDayKey(session.date)} because multiple sessions exist for that user/day`,
      );
      continue;
    }

    await prisma.workoutSession.update({
      where: { id: session.id },
      data: { date: normalizedDate },
    });
    updated++;
  }

  console.log(`Scanned: ${sessions.length} workout sessions`);
  console.log(`Updated: ${updated}`);
  console.log(`Already normalized: ${alreadyNormalized}`);
  console.log(`Skipped due to duplicate user/day sessions: ${skippedDuplicates}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Done.");
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
