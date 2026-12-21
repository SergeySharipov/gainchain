import type { ReactNode } from "react";

/** One of the three things the app is for: why it matters, how the app helps, and the screens. */
export function FeatureSection({
  title,
  titleClassName,
  why,
  how,
  children,
}: {
  title: string;
  titleClassName: string;
  why: string;
  how: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-10 py-16 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-28">
      <div className="max-w-md space-y-5">
        <h2 className={`font-display text-5xl leading-none text-balance sm:text-6xl ${titleClassName}`}>
          {title}
        </h2>
        <p className="text-xl leading-snug">{why}</p>
        <p className="leading-relaxed text-muted-foreground">{how}</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 sm:items-start">{children}</div>
    </section>
  );
}
