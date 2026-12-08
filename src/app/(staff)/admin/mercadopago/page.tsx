import { redirect } from "next/navigation";

/** La carga de reportes de Mercado Pago se retiró del panel (no se usaba): la conciliación es manual en «Pedidos». La dirección vieja sigue llevando ahí. */
export default function MercadoPagoRedirect(): never {
  redirect("/admin");
}
