import Link from "next/link";
import { ROUTES } from "@/constants";
import { cn } from "@/lib/utils";

const linkClass =
  "inline-flex min-h-11 items-center rounded-sm underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/60";

export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={cn("flex flex-wrap gap-x-6", className)}>
      <Link href={ROUTES.TERMS} className={linkClass}>
        Terms and Conditions
      </Link>
      <Link href={ROUTES.PRIVACY} className={linkClass}>
        Privacy Policy
      </Link>
    </nav>
  );
}
