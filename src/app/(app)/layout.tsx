import { Providers } from "@/providers";
import { BottomNav } from "@/components/layout/bottom-nav";
import { HydrationGate } from "@/components/layout/hydration-gate";
import { MobileContainer } from "@/components/layout/mobile-container";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <MobileContainer className="pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        <HydrationGate>{children}</HydrationGate>
      </MobileContainer>
      <BottomNav />
    </Providers>
  );
}
