"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dumbbell, BarChart3, User, Ruler, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/workout", label: "Workout", icon: Dumbbell },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/measurements", label: "Body", icon: Ruler },
  { href: "/goals", label: "Goals", icon: Trophy },
  { href: "/profile", label: "Profile", icon: User },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-[480px] px-2 pt-1 pb-2">
        <div className="grid grid-cols-5 gap-1">
          {tabs.map((tab) => {
            const isActive = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs transition-colors",
                  isActive
                    ? "font-bold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                <tab.icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} />
                <span className="leading-tight">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
