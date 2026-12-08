import type { Metadata } from "next";
import { SponsorsAdmin } from "@/components/sponsors-admin";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { mediaUrl } from "@/lib/site-settings";
import { MAX_SPONSORS } from "@/lib/sponsors-shared";

export const metadata: Metadata = { title: "Producción · Sponsors" };
export const dynamic = "force-dynamic";

export default async function SponsorsAdminPage() {
  const { supabase } = await requireStaff("/admin/sponsors", ["admin"]);
  const { data, error } = await supabase.from("sponsors").select("id, position, image_path, name, show_name, url").order("position");
  if (error) throw new Error(`No se pudieron leer los sponsors: ${error.message}`);
  const sponsors = (data ?? []).map((r) => ({ id: r.id, position: r.position, src: r.image_path ? mediaUrl(r.image_path) : null, name: r.name, showName: r.show_name, url: r.url }));

  return (
    <StaffPage current="sponsors" isAdmin title="Sponsors" width="wide"
      lead={<>Las marcas que acompañan a Cachorros. Se muestran en una tira que pasa sola en la página de inicio, en este orden; cada logo lleva a su enlace.
        Si no cargás ninguno, la tira no aparece.</>}>
      <SponsorsAdmin sponsors={sponsors} max={MAX_SPONSORS} />
    </StaffPage>
  );
}
