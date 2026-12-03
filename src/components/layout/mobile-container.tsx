import { cn } from "@/lib/utils";

export function MobileContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("max-w-[480px] mx-auto min-h-dvh w-full", className)}>
      {children}
    </div>
  );
}
