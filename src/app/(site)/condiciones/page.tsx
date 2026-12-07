import type { Metadata } from "next";

export const metadata: Metadata = { title: "Condiciones" };

export default function TermsPage() {
  return (
    <div className="page">
      <article className="prose">
        <h1 className="display d-l">Condiciones de compra</h1>
        <p className="alert alert--soft small">Borrador de maqueta. Saldos, identidad del vendedor y plazos se cierran con Cachorros antes de publicar.</p>
        <h2>Entradas</h2>
        <p>Cada entrada tiene un QR de ingreso único. Una vez usado, no vuelve a servir.</p>
        <h2>Reserva y pago</h2>
        <p>Al reservar te guardamos las entradas 30 minutos. El pago es por transferencia y se confirma cuando verificamos el movimiento en la cuenta.</p>
        <h2>Sin devoluciones</h2>
        <p>Las entradas no tienen devolución: cada una corresponde a una fecha determinada. Si tenés un problema con tu compra, escribinos por WhatsApp.</p>
      </article>
    </div>
  );
}
