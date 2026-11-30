import PortalFooter from "@/components/PortalFooter";
import PortalHeader from "@/components/PortalHeader";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PortalHeader />
      <main>{children}</main>
      <PortalFooter />
    </>
  );
}
