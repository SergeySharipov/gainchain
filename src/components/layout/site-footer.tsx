import { PAGE_WIDTH } from "@/components/landing/feature-section";
import { LegalLinks } from "@/components/layout/legal-links";
import { cn } from "@/lib/utils";

/** The footer of the public pages: landing, terms and privacy. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border text-sm text-muted-foreground">
      <div
        className={cn(
          PAGE_WIDTH,
          "flex flex-col gap-3 py-8 sm:flex-row sm:items-center sm:justify-between",
        )}
      >
        <p>© 2026 Serhii Sharipov — Designed &amp; built in Toronto.</p>
        <LegalLinks />
      </div>
    </footer>
  );
}
