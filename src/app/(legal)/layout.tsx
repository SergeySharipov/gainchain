import type { Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { PAGE_WIDTH } from "@/components/landing/feature-section";
import { SiteFooter } from "@/components/layout/site-footer";
import { cn } from "@/lib/utils";
import appIcon from "../../../public/web-app-manifest-512x512.png";

// The app turns zoom off; a page people read should allow it.
export const viewport: Viewport = { maximumScale: 5, userScalable: true };

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className={cn(PAGE_WIDTH, "py-5")}>
        <Link
          href="/"
          className="inline-flex items-center gap-1 rounded-md text-xl font-extrabold outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/60"
        >
          {/* The icon file has black padding; the negative margin lines its edge up with the text below. */}
          <Image src={appIcon} alt="" width={64} height={64} className="-my-2 -ml-2.5" />
          GainChain
        </Link>
      </header>
      <main className={cn(PAGE_WIDTH, "flex-1 pt-6 pb-16")}>
        <article className="max-w-2xl leading-relaxed text-foreground/80 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h1]:text-4xl [&_h1]:font-bold [&_h1]:text-balance [&_h1]:text-foreground [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:mt-2 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
