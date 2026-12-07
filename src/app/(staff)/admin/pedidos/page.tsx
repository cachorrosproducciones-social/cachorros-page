import { redirect } from "next/navigation";

/** «Pedidos» y «Conciliación» son ahora una sola pantalla en /admin; la dirección vieja sigue llevando ahí. */
export default function OrdersRedirect(): never {
  redirect("/admin");
}
