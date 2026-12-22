"use client";

import { ErrorScreen } from "@/components/layout/error-screen";
import "./globals.css";

/** Stands in for the root layout when that is what crashed. */
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body>
        <title>Something went wrong | GainChain</title>
        <ErrorScreen {...props} />
      </body>
    </html>
  );
}
