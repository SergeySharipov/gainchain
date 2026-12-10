import { ClearQueryCache } from "@/components/layout/clear-query-cache";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ClearQueryCache />
      {children}
    </>
  );
}
