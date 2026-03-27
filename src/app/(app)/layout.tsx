import { Providers } from "@/providers";
import { BottomNav } from "@/components/layout/bottom-nav";
import { MobileContainer } from "@/components/layout/mobile-container";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <MobileContainer className="pb-20">
        {children}
      </MobileContainer>
      <BottomNav />
    </Providers>
  );
}
