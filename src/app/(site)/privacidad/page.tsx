import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, type LegalSection } from "@/components/legal-page";
import { mercadoPago } from "@/lib/mercadopago/config";

export const metadata: Metadata = { title: "Privacidad", description: "Qué datos personales pide Cachorros Producciones, para qué los usa, quién los ve y cómo ejercer tus derechos." };

// Describe lo que la plataforma guarda hoy. Si se agrega analítica, publicidad, otro proveedor u otro dato, actualizá este texto.
// Con Mercado Pago configurado el archivo solo se pide en las excepciones; sin él, se sube siempre. El texto sigue a la configuración.
const sections = (automatic: boolean): LegalSection[] => [
  { id: "responsable", title: "Responsable", body: (
    <p>Cachorros Producciones (Córdoba, Argentina) es responsable de los datos personales que se tratan en este sitio, conforme a la Ley 25.326 de Protección de los Datos Personales.</p>
  ) },
  { id: "datos", title: "Qué datos tratamos", body: (
    <ul>
      <li><b>Tu cuenta:</b> nombre y apellido, correo, número de celular y contraseña (se guarda cifrada; nadie del equipo puede verla), y qué versión de los textos legales aceptaste y cuándo.</li>
      <li><b>Tus compras:</b> evento, cantidad, importe, estado del pedido, entradas emitidas y momento del ingreso.</li>
      <li><b>El pago:</b> {automatic
        ? "el número de operación, el importe y la fecha que tu dispositivo lee del comprobante, con los que buscamos la transferencia en Mercado Pago. El archivo del comprobante, que puede incluir datos bancarios tuyos, se guarda solo si el pago no se confirma al momento por su número, para que lo revise una persona."
        : "el comprobante que subís, que puede incluir datos bancarios tuyos, y los datos de la transferencia con los que la verificamos."}</li>
      <li><b>Datos técnicos:</b> registros del servidor, como la dirección IP, y conteos para frenar abusos.</li>
      <li><b>Imágenes:</b> fotos y videos tomados en los eventos.</li>
    </ul>
  ) },
  { id: "usos", title: "Para qué los usamos", body: (
    <>
      <p>Para crear y proteger tu cuenta, reservar entradas, verificar el pago, emitir y validar tus QR, avisarte por correo sobre tu compra, atender consultas, escribirte por WhatsApp o correo si hay algo que resolver de tu compra, prevenir fraudes y cumplir obligaciones legales. También para difundir nuestros eventos con fotos y videos.</p>
      <p>No vendemos tus datos ni los usamos para publicidad de terceros. Nombre, correo, celular y comprobante son necesarios para comprar: sin ellos no podemos venderte una entrada.</p>
    </>
  ) },
  { id: "acceso", title: "Quién puede verlos", body: (
    <>
      <p>Solo las personas del equipo que lo necesitan: administración y cobros ven tu cuenta, tus pedidos y comprobantes. El control de puerta valida el QR sin ver tu nombre ni tu correo. El QR contiene un código, no tus datos.</p>
      <p>Usamos proveedores que tratan datos por nuestra cuenta: alojamiento del sitio, base de datos y archivos (Vercel y Supabase), envío de correo y Google Drive, donde guardamos las fotos y videos de los eventos que ves en la galería. Sus servidores pueden estar fuera de Argentina. También entregamos datos si una autoridad competente lo exige.</p>
      {automatic ? <p>Para verificar las transferencias consultamos en Mercado Pago los pagos que recibió nuestra cuenta. No le enviamos los datos de tu cuenta del sitio.</p> : null}
    </>
  ) },
  { id: "cookies", title: "Cookies", body: (
    <p>Usamos únicamente las cookies necesarias para mantener tu sesión iniciada y proteger el ingreso. No usamos cookies de publicidad ni de analítica. Si las bloqueás, no vas a poder ingresar a tu cuenta.</p>
  ) },
  { id: "plazos", title: "Cuánto tiempo los guardamos", body: (
    <ul>
      <li>Tu cuenta, mientras la mantengas.</li>
      <li>{automatic
        ? "Los archivos de comprobantes que guardamos, hasta 30 días después del evento."
        : "Los comprobantes, hasta 30 días después del evento."}</li>
      <li>Los registros de compras confirmadas, el tiempo que exijan las obligaciones legales, contables e impositivas, aun si pedís la baja de la cuenta.</li>
    </ul>
  ) },
  { id: "derechos", title: "Tus derechos", body: (
    <>
      <p>Podés pedir acceso a tus datos, corregirlos, actualizarlos o eliminarlos, y pedir que bajemos una foto o video donde aparezcas. Escribinos por los canales de <a href="#contacto-legal">Contacto</a>; podemos pedirte que acredites tu identidad.</p>
      <p>El acceso es gratuito, a intervalos no inferiores a seis meses salvo que acredites un interés legítimo (art. 14, inc. 3, Ley 25.326). Respondemos el pedido de acceso dentro de los 10 días corridos, y el de rectificación o supresión dentro de los 5 días hábiles.</p>
      <p>La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.</p>
    </>
  ) },
  { id: "cambios", title: "Cambios en esta política", body: (
    <p>Si la actualizamos, publicamos acá la versión nueva y te pedimos que la aceptes antes de tu próxima compra. Las reglas de compra están en las <Link href="/condiciones">Condiciones de compra</Link>.</p>
  ) },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      intro={<p>Qué datos pedimos, para qué y cómo controlarlos.</p>}
      sections={sections(mercadoPago() !== null)}
      other={{ href: "/condiciones", label: "Condiciones de compra" }}
    />
  );
}
