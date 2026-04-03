import { Providers } from "@/providers";
import { MobileContainer } from "@/components/layout/mobile-container";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <MobileContainer>{children}</MobileContainer>
    </Providers>
  );
}
