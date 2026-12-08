import type { ReactNode } from "react";
import { PageLoader } from "@/components/page-loader";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { archivo } from "../fonts";
import "./disco.css";

// La cabecera lee la próxima fecha del catálogo: nada de esto debe quedar congelado en el build.
export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`shell ${archivo.variable}`}>
      <PageLoader />
      <SiteHeader />
      <main id="contenido" tabIndex={-1}>{children}</main>
      <SiteFooter />
      <WhatsAppButton />
    </div>
  );
}
