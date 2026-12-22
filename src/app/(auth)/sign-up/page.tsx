"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthHeading } from "@/components/layout/auth-heading";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGoogleSignIn } from "@/hooks/use-google-sign-in";
import { APP_COOKIES, ROUTES, VALIDATION } from "@/constants";
import { setCookie } from "@/lib/cookies";
import { cn } from "@/lib/utils";
import { NO_CONNECTION, postJson } from "@/lib/post-json";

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
  const [termsMissing, setTermsMissing] = useState(false);
  const termsRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const google = useGoogleSignIn();

  /** Whether the box is ticked; if not, points the user to it. */
  function checkTerms() {
    if (acceptedTerms) return true;
    setTermsMissing(true);
    termsRef.current?.focus({ preventScroll: true });
    termsRef.current?.scrollIntoView({ block: "center" });
    return false;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!checkTerms()) return;

    if (password.length < VALIDATION.PASSWORD_MIN_LENGTH) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);

    const failure = await postJson("/api/auth/sign-up", { name, email, password, acceptedTerms });

    if (failure) {
      setLoading(false);
      setError(failure);
      return;
    }

    // Auto sign-in after successful registration. Every way out leaves the page,
    // so the button stays loading until the next one replaces it.
    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        // Account was created but auto-signin failed — redirect to sign-in
        router.push(ROUTES.SIGN_IN);
      } else {
        router.refresh();
        router.push(ROUTES.ONBOARDING);
      }
    } catch {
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

          {/* Above both ways to sign up, since it applies to both. */}
          <div
            className={cn(
              "space-y-2 rounded-xl border p-4 text-left text-sm",
              termsMissing ? "border-destructive" : "border-border",
            )}
          >
            <label className="flex items-start gap-3">
              <input
                ref={termsRef}
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  setTermsMissing(false);
                }}
                aria-invalid={termsMissing}
                aria-describedby={termsMissing ? "terms-missing" : undefined}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>
                I&apos;m {VALIDATION.AGE_MIN} or older and agree to the{" "}
                <Link href={ROUTES.TERMS} target="_blank" className="underline hover:text-primary">
                  Terms and Conditions
                </Link>{" "}
                and{" "}
                <Link href={ROUTES.PRIVACY} target="_blank" className="underline hover:text-primary">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {termsMissing && (
              <p id="terms-missing" role="alert" className="text-destructive">
                Tick this box to create your account.
              </p>
            )}
          </div>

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

            {error && (
              <p className="text-sm text-destructive text-left">{error}</p>
            )}

            <Button
              type="submit"
              pending={loading}
              disabled={google.pending}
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
            pending={google.pending}
            disabled={loading}
            onClick={async () => {
              setError("");
              if (!checkTerms()) return;
              setCookie(APP_COOKIES.ACCEPTED_TERMS, "1", { maxAge: 10 * 60 });
              if (!(await google.start(ROUTES.ONBOARDING))) setError(NO_CONNECTION);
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
