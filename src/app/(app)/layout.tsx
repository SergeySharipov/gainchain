import { Providers } from "@/providers";
import { BottomNav } from "@/components/layout/bottom-nav";
import { MobileContainer } from "@/components/layout/mobile-container";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <MobileContainer className="pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        {children}
      </MobileContainer>
      <BottomNav />
    </Providers>
  );
}
