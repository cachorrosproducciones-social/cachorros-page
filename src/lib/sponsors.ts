import "server-only";
import { unstable_cache } from "next/cache";
import { mediaUrl, SITE_TAG } from "./site-settings";
import { sponsorAlt } from "./sponsors-shared";
import { createPublicClient } from "./supabase/server";

/** Un sponsor tal como lo muestra el sitio: logo ya resuelto a su dirección pública (o null: se muestra el nombre escrito). */
export interface Sponsor {
  id: string;
  src: string | null;
  alt: string;
  /** Nombre visible: debajo del logo si se eligió mostrarlo, o como marca escrita si no hay logo. Null si no se muestra. */
  label: string | null;
  url: string | null;
}

async function readSponsors(): Promise<Sponsor[]> {
  const { data, error } = await createPublicClient().from("sponsors").select("id, image_path, name, show_name, url").order("position").limit(40);
  if (error || !data) return [];
  return data.map((r) => ({ id: r.id, src: r.image_path ? mediaUrl(r.image_path) : null, alt: sponsorAlt(r.name, r.url), label: r.name && (r.show_name || !r.image_path) ? r.name : null, url: r.url }));
}

/** Misma caché e invalidación que los ajustes del sitio (SITE_TAG): el panel la refresca al instante. Ante un error, sin sponsors. */
export const getSponsors = unstable_cache(async () => readSponsors().catch(() => []), ["sponsors"], { revalidate: 30, tags: [SITE_TAG] });
