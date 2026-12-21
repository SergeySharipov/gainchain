import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The landing page's content column, for sections whose background is wider than it. */
export const PAGE_WIDTH = "mx-auto w-full max-w-6xl px-5 sm:px-8";

/** One of the three things the app is for: why it matters, how the app helps, and the screens. */
export function FeatureSection({
  title,
  titleClassName,
  className,
  why,
  how,
  children,
}: {
  title: string;
  titleClassName: string;
  /** The section's background, which runs the full width of the window. */
  className: string;
  why: string;
  how: string;
  children: ReactNode;
}) {
  return (
    <section className={className}>
      <div className={cn(PAGE_WIDTH, "grid gap-10 py-16 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-28")}>
        <div className="max-w-md space-y-5">
          <h2 className={`font-display text-5xl leading-none text-balance sm:text-6xl ${titleClassName}`}>
            {title}
          </h2>
          <p className="text-xl leading-snug">{why}</p>
          <p className="leading-relaxed text-foreground/80">{how}</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 sm:items-start">{children}</div>
      </div>
    </section>
  );
}
