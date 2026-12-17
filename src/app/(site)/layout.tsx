import type { ReactNode } from "react";
import { HideOnAccount } from "@/components/hide-on-account";
import { PageLoader } from "@/components/page-loader";
import { SiteFooter } from "@/components/site-header";
import { SiteHeader } from "@/components/site-nav";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { archivo } from "../fonts";
import "./disco.css";

// El pie refleja los ajustes públicos del sitio.
export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`shell ${archivo.variable}`}>
      <PageLoader />
      <SiteHeader />
      <main id="contenido" tabIndex={-1}>{children}</main>
      <HideOnAccount><SiteFooter /></HideOnAccount>
      <WhatsAppButton />
    </div>
  );
}
