import type { MetadataRoute } from "next";
import { listGallery, listUpcoming } from "@/lib/catalog";

export const dynamic = "force-dynamic";

/** Solo contenido público. Los borradores no están en `agenda` para `anon`, así que no pueden aparecer. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://127.0.0.1:3000";
  const [up, past] = await Promise.all([listUpcoming(), listGallery()]);
  return [
    ...["", "/eventos", "/galeria", "/privacidad", "/condiciones"].map((p) => ({ url: `${base}${p}` })),
    ...[...up, ...past].map((e) => ({ url: `${base}/eventos/${e.slug}` })),
  ];
}
