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
    <nav className="fixed bottom-0 left-0 right-0 z-50 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-[480px] glass border border-glass-border rounded-3xl p-2">
        <div className="grid grid-cols-5 gap-1">
          {tabs.map((tab) => {
            const isActive = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[11px] transition-all",
                  isActive
                    ? "text-cyan"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <tab.icon className="h-[18px] w-[18px]" />
                <span className="font-medium leading-tight">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
