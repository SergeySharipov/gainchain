"use client";

import { useEffect } from "react";
import {
  SessionProvider as NextAuthSessionProvider,
  useSession,
} from "next-auth/react";
import { usePathname } from "next/navigation";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const pathname = usePathname();

  useEffect(() => {
    if (
      status === "unauthenticated" &&
      !pathname.startsWith("/sign-in") &&
      !pathname.startsWith("/sign-up") &&
      !pathname.startsWith("/forgot-password") &&
      !pathname.startsWith("/reset-password")
    ) {
      window.location.href = "/sign-in";
    }
  }, [status, pathname]);

  return <>{children}</>;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextAuthSessionProvider>
      <AuthGuard>{children}</AuthGuard>
    </NextAuthSessionProvider>
  );
}
