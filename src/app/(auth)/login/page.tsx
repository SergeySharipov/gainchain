"use client";

import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-navy flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold font-mono text-cyan">
            GainChain
          </h1>
          <p className="text-muted-foreground text-sm">
            Train. Earn. Evolve.
          </p>
        </div>

        <div className="glass rounded-2xl p-8 space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              Welcome back
            </h2>
            <p className="text-sm text-muted-foreground">
              Sign in to track your gains
            </p>
          </div>

          <Button
            onClick={() => signIn("google", { callbackUrl: "/workout" })}
            className="w-full bg-cyan text-navy hover:bg-cyan/90 font-semibold h-12 text-base"
          >
            Continue with Google
          </Button>

          {process.env.NODE_ENV !== "production" && (
            <Button
              variant="outline"
              className="w-full border-glass-border text-muted-foreground h-10"
              onClick={() => {
                window.location.href = "/api/dev-login";
              }}
            >
              Dev Login (no OAuth)
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          AI-powered gym tracking with BTC rewards
        </p>
      </div>
    </div>
  );
}
