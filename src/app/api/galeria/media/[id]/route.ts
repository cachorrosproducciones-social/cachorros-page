import { NextResponse, type NextRequest } from "next/server";
import { isDriveId } from "@/lib/drive/rules";
import { driveCall, driveGalleryConfig } from "@/lib/gallery-drive";
import { capRange, thumbAt } from "@/lib/gallery-drive-rules";
import { findDriveItem } from "@/lib/gallery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CACHE = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";
/** Si la API de Drive rechazó un video (suele tardar ~5 s en negarse), durante un rato se va directo al enlace de descarga: así no se pierde ese tiempo en cada pedido. */
let apiBlockedUntil = 0;
const API_BLOCK_MS = 10 * 60_000;
const none = (status: number) => new NextResponse(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Entrega una pieza de la galería (la clave de API de Drive nunca llega al navegador). Solo sirve archivos que están en la lista de la
 * galería: pedir cualquier otro id da 404. Fotos: miniatura del tamaño de pantalla (Drive la convierte a JPEG, también las HEIC).
 * Videos: se pasan los bytes que pide el navegador, con un tope por pedido, porque en la web solo se ven unos segundos.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cfg = driveGalleryConfig();
  if (!cfg || !isDriveId(id)) return none(404);
  const item = await findDriveItem(id);
  if (!item) return none(404);
  const poster = request.nextUrl.searchParams.get("thumb") === "1";

  try {
    if (item.kind === "image" || poster) {
      const meta = await driveCall<{ thumbnailLink?: string }>(cfg, `/files/${id}`, { fields: "thumbnailLink" });
      const link = meta.thumbnailLink ? thumbAt(meta.thumbnailLink, poster ? 720 : 1400) : null;
      // Solo se descarga de los servidores de imágenes de Google.
      if (!link || !new URL(link).hostname.endsWith(".googleusercontent.com")) return none(404);
      const up = await fetch(link, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
      if (!up.ok || !up.body) return none(502);
      return new NextResponse(up.body, { headers: { "Content-Type": up.headers.get("content-type") ?? "image/jpeg", "Cache-Control": CACHE } });
    }

    // Primero la API; si Google la frena (pide "demasiadas consultas automáticas"), el enlace de descarga público del archivo.
    const range = capRange(request.headers.get("range"));
    const sources = [
      `https://www.googleapis.com/drive/v3/files/${id}?${new URLSearchParams({ alt: "media", key: cfg.key })}`,
      `https://drive.usercontent.google.com/download?${new URLSearchParams({ id, export: "download", confirm: "t" })}`,
    ];
    const ordered = Date.now() < apiBlockedUntil ? [sources[1]!, sources[0]!] : sources;
    let up: Response | null = null;
    for (const url of ordered) {
      const r = await fetch(url, { headers: { Range: range }, signal: AbortSignal.timeout(30_000), cache: "no-store" }).catch(() => null);
      if (r && (r.status === 200 || r.status === 206) && r.body && (r.headers.get("content-type") ?? "").startsWith("video/")) { up = r; if (url === sources[0]) apiBlockedUntil = 0; break; }
      await r?.body?.cancel().catch(() => {});
      if (url === sources[0]) apiBlockedUntil = Date.now() + API_BLOCK_MS;
    }
    if (!up) return none(502);
    const type = up.headers.get("content-type") ?? "";
    const headers: Record<string, string> = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": CACHE };
    for (const h of ["content-range", "content-length"]) { const v = up.headers.get(h); if (v) headers[h] = v; }
    return new NextResponse(up.body, { status: up.status, headers });
  } catch {
    return none(502);
  }
}
