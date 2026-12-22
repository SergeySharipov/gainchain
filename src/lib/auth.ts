import NextAuth, { CredentialsSignin } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/normalize-email";
import { clientIp, rateLimit, refundRateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { APP_COOKIES, ROUTES, SIGN_IN_RATE_LIMITED } from "@/constants";

/**
 * Auth.js failures that mean something is broken, not that a sign-in was refused.
 * Matched on Auth.js's own `type`: class names don't survive minifying.
 */
const AUTH_FAULTS = ["AdapterError", "CallbackRouteError"];

/** Tells the sign-in page to say "too many attempts" rather than "wrong password". */
class TooManySignIns extends CredentialsSignin {
  code = SIGN_IN_RATE_LIMITED;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  basePath: "/api/auth",
  adapter: PrismaAdapter(prisma),
  providers: [
    Google,
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        if (typeof credentials?.email !== "string" || !credentials.password) return null;

        const email = normalizeEmail(credentials.email);
        const ip = clientIp(request);
        const emailAndIp = `${email}:${ip}`;
        // Counted before the password is checked, so guesses sent all at once
        // are stopped too. A correct password is given back below.
        if ((await rateLimit("SIGN_IN_IP", ip)) ?? (await rateLimit("SIGN_IN", emailAndIp))) {
          throw new TooManySignIns();
        }

        const user = await prisma.user.findUnique({ where: { email } });

        if (!user?.password) return null;

        const valid = await bcrypt.compare(
          credentials.password as string,
          user.password
        );
        if (!valid) return null;

        await Promise.all([
          refundRateLimit("SIGN_IN_IP", ip),
          refundRateLimit("SIGN_IN", emailAndIp),
        ]);

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  session: { strategy: "jwt" },
  logger: {
    error(error) {
      console.error("[auth]", error);
      if (!("type" in error) || !AUTH_FAULTS.includes(String(error.type))) return;
      const cause = (error.cause as { err?: unknown } | undefined)?.err;
      reportError(cause ?? error, "auth");
    },
  },
  pages: {
    signIn: ROUTES.SIGN_IN,
  },
  callbacks: {
    /**
     * Google creates an account for anyone new, from the sign-in page too. Only
     * let it once the 18+ and terms box on the sign-up page has been ticked.
     */
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      const { provider, providerAccountId } = account;
      const linked = await prisma.account.findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId } },
        select: { userId: true },
      });
      if (linked) return true;
      // An email that signed up with a password: Auth.js refuses it with its own error.
      const email = profile?.email;
      if (email && (await prisma.user.findUnique({ where: { email }, select: { id: true } }))) {
        return true;
      }
      const accepted = (await cookies()).get(APP_COOKIES.ACCEPTED_TERMS)?.value === "1";
      return accepted || `${ROUTES.SIGN_UP}?from=google`;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        // Lets requireAuth refuse a login older than the last password reset.
        token.signedInAt = Date.now();
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      if (typeof token.signedInAt === "number") {
        session.signedInAt = token.signedInAt;
      }
      return session;
    },
  },
});
