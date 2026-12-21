import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ClearQueryCache } from "@/components/layout/clear-query-cache";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      <ClearQueryCache />
      <Link
        href="/"
        className="absolute top-3 left-3 flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Home page
      </Link>
      {children}
    </div>
  );
}
