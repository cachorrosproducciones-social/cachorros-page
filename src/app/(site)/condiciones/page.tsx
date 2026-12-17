import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { mercadoPago } from "@/lib/mercadopago/config";

export const metadata: Metadata = { title: "Condiciones", description: "Condiciones de compra de entradas de Cachorros Producciones: reserva, pago por transferencia, QR de ingreso, cancelaciones y reclamos." };

// Cada regla describe lo que hace la plataforma hoy. Si cambia el comportamiento (plazo de reserva, tope por pedido, estados), cambiá este texto.
// Con Mercado Pago configurado el archivo solo se pide en las excepciones; sin él, se sube siempre. El texto sigue a la configuración.
const sections = (automatic: boolean): LegalSection[] => [
  { id: "alcance", title: "Quién vende y qué regulan", body: (
    <p>Estas condiciones rigen la compra de entradas para las noches y encuentros de salsa y bachata que organiza Cachorros Producciones, en Córdoba, Argentina, a través de este sitio. La fecha, el horario, el salón y el precio de cada evento son los que figuran en su ficha.</p>
  ) },
  { id: "cuenta", title: "Tu cuenta", body: (
    <>
      <p>Para comprar necesitás una cuenta con tu nombre, un correo confirmado, tu número de celular y la aceptación de estas condiciones y de la <Link href="/privacidad">Política de privacidad</Link>.</p>
      <p>Cuidá tu contraseña: desde tu cuenta se ven tus entradas. Si creés que alguien más entró, cambiala y avisanos.</p>
    </>
  ) },
  { id: "reserva", title: "Reserva", body: (
    <ul>
      <li>Al reservar te guardamos las entradas <b>30 minutos</b> para que transfieras y presentes el comprobante. El precio queda fijo para ese pedido.</li>
      <li>Podés reservar hasta 6 entradas por pedido, según el cupo disponible.</li>
      <li>Los precios están en pesos argentinos y pueden cambiar de una tanda a otra.</li>
      <li>Reservar no cobra nada. Mientras no subas el comprobante, podés cancelar la reserva desde el pedido.</li>
      <li>Si el plazo vence sin comprobante, la reserva se anula y las entradas vuelven a la venta.</li>
    </ul>
  ) },
  { id: "pago", title: "Pago y confirmación", body: (
    <>
      <p>Se paga por <b>transferencia</b>, por el importe exacto y al alias que muestra tu pedido. No pedimos ni guardamos datos de tarjetas.</p>
      <p>{automatic
        ? "Después presentás el comprobante (imagen o PDF). Verificamos en Mercado Pago que el dinero haya ingresado en la cuenta: el comprobante por sí solo no confirma la compra. Si no se confirma al momento, guardamos el archivo (hasta 30 días después del evento) y, si hace falta, lo revisa una persona. El resultado lo ves en «Mi cuenta»."
        : "Después subís el comprobante (JPG, PNG o PDF, hasta 5 MB). Una persona verifica que el dinero haya ingresado: el comprobante por sí solo no confirma la compra. Te avisamos el resultado y lo ves en «Mi cuenta»."}</p>
      {automatic ? <p>Si no podemos verificar el pago y no tenemos el archivo del comprobante, tu pedido te lo pide: tenés <b>24 horas</b> para subirlo. Si no llega en ese plazo, las entradas vuelven a la venta. Todavía podés enviarlo como comprobante fuera de plazo. El aviso aparece en tu pedido, así que revisalo después de presentar el comprobante.</p> : null}
      <ul>
        <li><b>Confirmado:</b> se emiten tus entradas con QR.</li>
        <li><b>Observado:</b> te explicamos qué corregir; el cupo sigue reservado mientras lo resolvemos.</li>
        <li><b>Rechazado:</b> te informamos el motivo.</li>
        <li><b>Comprobante fuera de plazo:</b> lo revisamos si todavía hay cupo.</li>
      </ul>
      <p>Si recibimos tu dinero y no podemos entregarte las entradas, te lo devolvemos.</p>
    </>
  ) },
  { id: "entradas", title: "Entradas e ingreso", body: (
    <ul>
      <li>Cada entrada tiene un QR propio que sirve <b>para un solo ingreso</b>. Está en «Mis entradas».</li>
      <li>Entra quien presenta primero el QR: no lo publiques ni lo reenvíes a quien no va a usarlo.</li>
      <li>Abrí tus entradas antes de llegar al salón, por si no hay buena señal.</li>
      <li>La entrada vale solo para el evento y la fecha para los que se emitió.</li>
    </ul>
  ) },
  { id: "devoluciones", title: "Cambios y devoluciones", body: (
    <>
      <p>Cada entrada corresponde a una fecha determinada: <b>una vez confirmada la compra no hacemos cambios ni devoluciones</b>. Si tenés un problema con tu pedido, escribinos.</p>
      <p>Esto no limita los derechos que la Ley 24.240 de Defensa del Consumidor y demás normas aplicables te reconocen y que no se pueden renunciar.</p>
    </>
  ) },
  { id: "cancelaciones", title: "Si se cancela o cambia un evento", body: (
    <p>Si Cachorros Producciones cancela o reprograma un evento, o cambia algo esencial de lo ofrecido, te avisamos. Podés aceptar la nueva fecha o una alternativa equivalente, o pedir la devolución de lo que pagaste, como prevé el artículo 10 bis de la Ley 24.240.</p>
  ) },
  { id: "imagen", title: "Fotos y videos en los eventos", body: (
    <p>En los eventos se pueden tomar fotos y videos de la pista, que mostramos en este sitio (sección «Ustedes!») y en nuestras redes. Si aparecés en una publicación y querés que la quitemos, escribinos y la bajamos.</p>
  ) },
  { id: "cambios", title: "Cambios en estas condiciones", body: (
    <p>Si actualizamos este texto, te pediremos que aceptes la versión nueva antes de tu próxima compra. A las compras ya confirmadas se aplican las condiciones que aceptaste al hacerlas.</p>
  ) },
  { id: "reclamos", title: "Reclamos y ley aplicable", body: (
    <p>Rigen las leyes de la República Argentina. Podés reclamarnos directamente y también ante los organismos de <ExternalLink href="https://www.argentina.gob.ar/economia/industria-y-comercio/defensadelconsumidor">Defensa del Consumidor</ExternalLink>. Nada de este texto te obliga a litigar fuera de la jurisdicción que la ley te garantiza como consumidor.</p>
  ) },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Condiciones de compra"
      intro={<p>Cómo se reserva, se paga y se usa una entrada.</p>}
      sections={sections(mercadoPago() !== null)}
      other={{ href: "/privacidad", label: "Política de privacidad" }}
    />
  );
}
