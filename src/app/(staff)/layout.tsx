import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/toast";

// El panel y la puerta nunca se indexan, aunque el sitio público sí lo haga.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Superficies de personal (panel, puerta e ingreso). Sin barra superior: el panel lateral es la navegación y el contenido usa todo el alto. Los avisos de resultado (abajo a la izquierda) viven acá. */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <div className="staff-shell">
        <main id="contenido" tabIndex={-1} style={{ flex: 1, display: "flex", flexDirection: "column" }}>{children}</main>
      </div>
    </ToastProvider>
  );
}
