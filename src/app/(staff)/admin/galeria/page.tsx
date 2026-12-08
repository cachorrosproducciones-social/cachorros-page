import type { Metadata } from "next";
import { GalleryAdmin } from "@/components/gallery-admin";
import { Pager } from "@/components/pager";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { eventLabel } from "@/lib/format";
import { galleryUrl } from "@/lib/gallery";
import { PAGE_SIZE, rangeOf } from "@/lib/paging";

export const metadata: Metadata = { title: "Producción · Galería" };
export const dynamic = "force-dynamic";

export default async function GalleryAdminPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { supabase } = await requireStaff("/admin/galeria", ["admin"]);
  const page = Math.max(1, Math.floor(Number((await searchParams).p ?? 1)) || 1);
  const [from, to] = rangeOf(page);
  const [{ data: rows, count, error }, { data: events }] = await Promise.all([
    supabase.from("gallery_items").select("id, kind, path, poster_path, width, height, alt, event_id", { count: "exact" })
      .order("position", { ascending: true }).order("created_at", { ascending: true }).range(from, to),
    supabase.from("events").select("id, title, starts_at").order("starts_at", { ascending: false }).limit(200),
  ]);
  if (error) throw new Error(`No se pudo leer la galería: ${error.message}`);
  const total = count ?? 0;
  const items = (rows ?? []).map((r, i) => ({
    id: r.id,
    n: from + i + 1,
    kind: r.kind as "image" | "video",
    thumb: galleryUrl(r.poster_path ?? r.path),
    src: galleryUrl(r.path),
    width: r.width,
    height: r.height,
    alt: r.alt ?? "",
    eventId: r.event_id,
  }));

  return (
    <StaffPage current="galeria" isAdmin title="Galería" width="wide"
      lead={<>Fotos y videos cortos de las noches. Se muestran en la página Galería y las primeras 7 en «Así se baila» de la página de inicio, en este orden (lo último que subís va primero).</>}>
      <GalleryAdmin items={items} total={total} events={(events ?? []).map((e) => ({ id: e.id, label: eventLabel(e.title, e.starts_at) }))} />
      <Pager page={page} total={total} href={(n) => (n === 1 ? "/admin/galeria" : `/admin/galeria?p=${n}`)} label="Páginas de la galería" noun="piezas" />
      {total > PAGE_SIZE ? <p className="small mute">Mover antes o después cambia el lugar con la pieza vecina, aunque esté en otra página.</p> : null}
    </StaffPage>
  );
}
