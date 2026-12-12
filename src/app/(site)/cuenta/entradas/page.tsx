import { redirect } from "next/navigation";

/** Ruta compatible con los enlaces a entradas enviados en correos y pedidos. */
export default function MyTicketsPage() {
  redirect("/cuenta#entradas");
}
