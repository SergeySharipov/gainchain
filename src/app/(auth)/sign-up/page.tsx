"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthHeading } from "@/components/layout/auth-heading";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_COOKIES, ROUTES, VALIDATION } from "@/constants";
import { setCookie } from "@/lib/cookies";

/** Why someone who pressed Google on the sign-in page ended up here (see auth.ts). */
function FromGoogleNotice() {
  if (useSearchParams().get("from") !== "google") return null;
  return (
    <p role="status" className="text-left text-sm">
      There&apos;s no account for that Google login yet. To create one, tick the box below and
      continue with Google again.
    </p>
  );
}

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password.length < VALIDATION.PASSWORD_MIN_LENGTH) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);

    const res = await fetch("/api/auth/sign-up", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, acceptedTerms }),
    });

    const data = await res.json();

    if (!res.ok) {
      setLoading(false);
      setError(data.error ?? "Something went wrong.");
      return;
    }

    // Auto sign-in after successful registration
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      setLoading(false);

      if (result?.error) {
        // Account was created but auto-signin failed — redirect to sign-in
        router.push(ROUTES.SIGN_IN);
      } else {
        router.refresh();
        router.push(ROUTES.ONBOARDING);
      }
    } catch {
      setLoading(false);
      // Account was created — redirect to sign-in as fallback
      router.push(ROUTES.SIGN_IN);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8 text-center">
        <AuthHeading />

        <div className="bg-card rounded-2xl p-8 space-y-6">
          <div className="space-y-1 text-left">
            <h2 className="text-lg font-semibold text-foreground">Create account</h2>
            <p className="text-sm text-muted-foreground">Start tracking your gains today</p>
          </div>

          <Suspense>
            <FromGoogleNotice />
          </Suspense>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1 text-left">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
            </div>

            <label className="flex items-start gap-3 text-left text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                required
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>
                I&apos;m {VALIDATION.AGE_MIN} or older and agree to the{" "}
                <Link href={ROUTES.TERMS} target="_blank" className="underline hover:text-foreground">
                  Terms and Conditions
                </Link>{" "}
                and{" "}
                <Link href={ROUTES.PRIVACY} target="_blank" className="underline hover:text-foreground">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            {error && (
              <p className="text-sm text-destructive text-left">{error}</p>
            )}

            <Button
              type="submit"
              disabled={loading || !acceptedTerms}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold h-12 text-base"
            >
              {loading ? "Creating account…" : "Create Account"}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs text-muted-foreground">
              <span className="bg-card px-2">or</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={!acceptedTerms}
            onClick={() => {
              setCookie(APP_COOKIES.ACCEPTED_TERMS, "1", { maxAge: 10 * 60 });
              signIn("google", { callbackUrl: ROUTES.ONBOARDING });
            }}
            className="w-full border-border h-11"
          >
            Continue with Google
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
