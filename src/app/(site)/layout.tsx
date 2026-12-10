import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MobileBar } from "@/components/site/MobileBar";
import { SiteContentSync } from "@/components/site/SiteContentSync";
import { WhatsAppFloat } from "@/components/site/WhatsAppFloat";
import { CursorEcho } from "@/components/ui/CursorEcho";
import { BtnProposalSync } from "@/components/site/BtnProposal";
import { StructuredData } from "@/components/site/StructuredData";
import { fetchPublicSettingsServer } from "@/lib/data/settings-server";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await fetchPublicSettingsServer();
  return (
    <>
      <StructuredData openHours={settings.openHours} pricePerHour={settings.pricePerHour} />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-bone focus:text-ink focus:px-4 focus:py-3 font-mono-specs text-xs uppercase tracking-[0.12em]"
      >
        Saltar al contenido
      </a>
      <CursorEcho />
      <SiteContentSync />
      <Header />
      <main id="contenido" tabIndex={-1} className="outline-none">{children}</main>
      <Footer />
      <WhatsAppFloat />
      <MobileBar />
      <BtnProposalSync />
    </>
  );
}
