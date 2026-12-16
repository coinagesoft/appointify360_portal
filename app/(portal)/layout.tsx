import "./marketing.css";
import MarketingFooter from "@/components/marketing/Footer";
import PortalHeader from "@/components/PortalHeader";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PortalHeader />
      <main>{children}</main>
      <div className="marketing-site"><MarketingFooter /></div>
    </>
  );
}
