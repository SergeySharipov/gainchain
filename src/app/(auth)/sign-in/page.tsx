"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AuthHeading } from "@/components/layout/auth-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGoogleSignIn } from "@/hooks/use-google-sign-in";
import { SIGN_IN_RATE_LIMITED } from "@/constants";
import { callbackPath } from "@/lib/callback-path";
import { NO_CONNECTION } from "@/lib/post-json";

/** Read when signing in, not while rendering, so the page can stay static. */
const nextPage = () =>
  callbackPath(new URLSearchParams(window.location.search).get("callbackUrl"));

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const google = useGoogleSignIn();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    }).catch(() => null);

    if (!result) {
      setLoading(false);
      setError(NO_CONNECTION);
    } else if (result.error) {
      setLoading(false);
      setError(
        result.code === SIGN_IN_RATE_LIMITED
          ? "Too many sign-in attempts. Try again in about 15 minutes."
          : "Invalid email or password.",
      );
    } else {
      // Stays loading until the next page replaces this one.
      router.push(nextPage());
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8 text-center">
        <AuthHeading />

        <div className="bg-card rounded-2xl p-8 space-y-6">
          <div className="space-y-1 text-left">
            <h2 className="text-lg font-semibold text-foreground">Welcome back</h2>
            <p className="text-sm text-muted-foreground">Sign in to track your gains</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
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
              {loading ? "Signing in…" : "Sign In"}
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
              if (!(await google.start(nextPage()))) setError(NO_CONNECTION);
            }}
            className="w-full border-border h-11"
          >
            Continue with Google
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className="text-primary hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
