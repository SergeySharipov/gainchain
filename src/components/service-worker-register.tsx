"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Only the install prompt needs it. Browsers block it in some modes, and that isn't worth an error report.
      });
    }
  }, []);

  return null;
}
