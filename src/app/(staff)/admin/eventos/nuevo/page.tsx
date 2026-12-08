import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** «Nuevo evento» ahora es una ventana en la lista. La ruta se conserva para enlaces viejos. */
export default function NewEventPage() {
  redirect("/admin/eventos");
}
