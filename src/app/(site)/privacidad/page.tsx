import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacidad" };

export default function PrivacyPage() {
  return (
    <div className="page">
      <article className="prose">
        <h1 className="display d-l">Política de privacidad</h1>
        <p className="alert alert--soft small">Borrador de maqueta. El texto legal real, su versión y el responsable los define Cachorros antes de publicar (REQ-11).</p>
        <h2>Qué datos pedimos</h2>
        <p>Nombre, correo y contraseña para crear tu cuenta, y el comprobante de transferencia cuando comprás una entrada.</p>
        <h2>Para qué los usamos</h2>
        <p>Para confirmar tu cuenta, reservar entradas, verificar el pago, emitir tus QR y avisarte por correo sobre tu compra.</p>
        <h2>Cómo pedir acceso, corrección o baja</h2>
        <p>Canal de contacto a confirmar.</p>
      </article>
    </div>
  );
}
