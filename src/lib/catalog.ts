import "server-only";
import { unstable_cache } from "next/cache";
import type { Database } from "./database.types";
import { mediaUrl } from "./site-settings";
import { createPublicClient } from "./supabase/server";

type AgendaRow = Database["public"]["Views"]["agenda"]["Row"];

export type SaleStatus = "a_la_venta" | "proximamente" | "agotado" | "pausada" | "cerrada" | "cancelado" | "finalizado";

export interface PublicEvent {
  id: string;
  slug: string;
  title: string;
  summary: string;
  startsAt: string; // ISO absoluto; se muestra en hora de Córdoba (lib/format)
  venue: string;
  city: string;
  priceCents: number | null;
  saleStatus: SaleStatus;
  salesOpensAt: string | null;
  photo: string;
  photoAlt: string;
  photoPosition: string;
}

const FALLBACK_PHOTO = "/media/pista-02.jpg";

function toEvent(r: AgendaRow): PublicEvent {
  const photo = r.cover_path ? mediaUrl(r.cover_path) : FALLBACK_PHOTO;
  return {
    id: r.id!,
    slug: r.slug!,
    title: r.title!,
    summary: r.summary ?? "",
    startsAt: r.starts_at!,
    venue: r.venue_name!,
    city: r.venue_city!,
    priceCents: r.price_cents,
    saleStatus: r.sale_status as SaleStatus,
    salesOpensAt: r.sales_opens_at,
    photo,
    photoAlt: r.cover_alt ?? "",
    photoPosition: photo.endsWith("pista-01.jpg") ? "50% 25%" : "50% 50%",
  };
}

/**
 * Caché corta del contenido PÚBLICO (agenda, galería, fichas): 15 s, compartida entre pedidos, y se invalida al instante
 * cuando administración edita (`updateTag("catalog")`). El cupo y el precio que importan se vuelven a leer sin caché al reservar:
 * lo único que puede demorar hasta 15 s es el cartel «agotado» de la agenda.
 */
export const CATALOG_TAG = "catalog";
const cached = <A extends unknown[], R>(key: string, fn: (...a: A) => Promise<R>) => unstable_cache(fn, [key], { revalidate: 15, tags: [CATALOG_TAG] });

/** Próximas fechas publicadas (incluye canceladas, con su estado). Los borradores no existen para `anon` por RLS. */
export const listUpcoming = cached("catalog:upcoming", listUpcomingUncached);
async function listUpcomingUncached(): Promise<PublicEvent[]> {
  const { data, error } = await createPublicClient().from("agenda").select("*").neq("status", "finished").order("starts_at", { ascending: true });
  if (error) throw new Error(`No se pudo leer la agenda: ${error.message}`);
  return (data ?? []).map(toEvent);
}

/** Galería: ediciones finalizadas, la más reciente primero. */
export const listGallery = cached("catalog:gallery", listGalleryUncached);
async function listGalleryUncached(): Promise<PublicEvent[]> {
  const { data, error } = await createPublicClient().from("agenda").select("*").eq("status", "finished").order("starts_at", { ascending: false });
  if (error) throw new Error(`No se pudo leer la galería: ${error.message}`);
  return (data ?? []).map(toEvent);
}

export const getEventBySlug = cached("catalog:event", getEventBySlugUncached);
async function getEventBySlugUncached(slug: string): Promise<PublicEvent | null> {
  const { data, error } = await createPublicClient().from("agenda").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error(`No se pudo leer el evento: ${error.message}`);
  return data ? toEvent(data) : null;
}

export const getEventVenueAddress = cached("catalog:venue-address", async (slug: string): Promise<string | null> => {
  const { data } = await createPublicClient().from("events").select("venues(address)").eq("slug", slug).maybeSingle();
  const venue = data?.venues;
  return (Array.isArray(venue) ? venue[0]?.address : venue?.address)?.trim() || null;
});

/** Primera fecha con venta abierta (para los llamados a la acción de la portada). */
export function pickNextOnSale(events: PublicEvent[]): PublicEvent | null {
  return events.find((e) => e.saleStatus === "a_la_venta") ?? events.find((e) => e.saleStatus === "proximamente") ?? events[0] ?? null;
}
