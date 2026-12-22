"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";

/** Google sign-in that stays pending until the browser has left for Google. */
export function useGoogleSignIn() {
  const [pending, setPending] = useState(false);

  // Coming back from Google with Back can restore this page as it was left, still pending.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  /** Resolves false when Google sign-in couldn't be started. */
  async function start(callbackUrl: string) {
    setPending(true);
    try {
      await signIn("google", { callbackUrl });
      return true;
    } catch {
      setPending(false);
      return false;
    }
  }

  return { pending, start };
}
