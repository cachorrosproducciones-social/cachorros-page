import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { checkImage, checkVideoHead } from "@/lib/files";
import { GALLERY_BUCKET, GALLERY_LIMITS, GALLERY_TAG } from "@/lib/gallery";
import { messageFor } from "@/lib/orders";
import { isSameOrigin } from "@/lib/origin";
import { allow } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverUrl } from "@/lib/supabase/config";
import { getStaffUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PENDING = new RegExp(`^pending/(${UUID})\\.(jpg|png|webp|mp4|webm)$`);
const EVENT = new RegExp(`^${UUID}$`);

/** Bytes del objeto recién subido (bucket público). `range` pide solo el comienzo (videos). */
async function readObject(path: string, range?: number): Promise<Uint8Array | null> {
  const res = await fetch(`${serverUrl()}/storage/v1/object/public/${GALLERY_BUCKET}/${path}`, {
    headers: range ? { Range: `bytes=0-${range - 1}` } : undefined,
    cache: "no-store",
  });
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Paso 2 de la subida a la galería: comprueba lo que el navegador subió a «pending/» y recién entonces lo publica.
 * Defensas, en orden: origen → sesión → rol admin → frecuencia → rutas con el formato que entrega el paso 1 → CONTENIDO real
 * (imagen: firma y fin de archivo; video: firma y tamaño; nunca el nombre ni el tipo declarado) → se mueve a «items/» → registro
 * con la sesión del admin (la base vuelve a comprobar el rol y audita). Si algo falla, se borra lo subido.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return json({ error: "Origen no permitido." }, 403);
  const { supabase, user } = await getStaffUser();
  if (!user) return json({ error: "Ingresá para subir archivos." }, 401);
  const { data: roles } = await supabase.from("staff_roles").select("role");
  if (!(roles ?? []).some((r) => r.role === "admin")) return json({ error: messageFor("sin_permiso") }, 403);
  if (!(await allow(`galreg:${user.id}`, 40, 60_000))) return json({ error: "Subiste muchos archivos seguidos. Esperá un minuto y probá de nuevo." }, 429);

  let body: { kind?: unknown; path?: unknown; poster?: unknown; width?: unknown; height?: unknown; alt?: unknown; eventId?: unknown };
  try { body = await request.json(); } catch { return json({ error: "Pedido inválido." }, 400); }
  const kind = String(body.kind ?? "");
  const path = String(body.path ?? "");
  const poster = body.poster == null ? null : String(body.poster);
  const width = Math.round(Number(body.width)), height = Math.round(Number(body.height));
  const alt = String(body.alt ?? "").trim();
  const eventId = body.eventId ? String(body.eventId) : null;

  const admin = createAdminClient();
  const bucket = admin.storage.from(GALLERY_BUCKET);
  const pending = [path, poster].filter((p): p is string => !!p && PENDING.test(p));
  const discard = async (paths: string[]) => { if (paths.length) await bucket.remove(paths); };
  const fail = async (error: string, status: number) => { await discard(pending); return json({ error }, status); };

  const isVideo = kind === "video";
  if (!(kind === "image" || isVideo)) return fail("Pedido inválido.", 400);
  if (!PENDING.test(path) || /\.(mp4|webm)$/.test(path) !== isVideo) return fail("Pedido inválido.", 400);
  if (isVideo ? !(poster && PENDING.test(poster) && poster.endsWith(".jpg")) : poster !== null) return fail("Pedido inválido.", 400);
  if (!(width >= 1 && width <= 10000 && height >= 1 && height <= 10000)) return fail("No pudimos leer las medidas del archivo.", 400);
  if (alt && (alt.length < 3 || alt.length > 160)) return fail("La descripción tiene que tener entre 3 y 160 caracteres (o quedar vacía).", 400);
  if (eventId && !EVENT.test(eventId)) return fail("Pedido inválido.", 400);

  // Contenido real
  if (isVideo) {
    const head = await readObject(path, 64);
    const info = await bucket.info(path);
    const size = Number(info.data?.size ?? 0);
    if (!head || !checkVideoHead(head) || !path.endsWith(`.${checkVideoHead(head)!.ext}`)) return fail("El archivo no es un video MP4 o WebM válido.", 415);
    if (!(size > 0 && size <= GALLERY_LIMITS.videoBytes)) return fail("El video pesa más de 50 MB.", 413);
    const still = await readObject(poster!);
    const p = still ? checkImage(still) : null;
    if (!p?.ok || p.kind.mime !== "image/jpeg") return fail("No pudimos guardar el cuadro fijo del video. Probá de nuevo.", 415);
  } else {
    const bytes = await readObject(path);
    const c = bytes ? checkImage(bytes) : null;
    if (!c?.ok || !path.endsWith(`.${c.kind.ext}`)) return fail("La imagen no es válida o está incompleta. Volvé a elegirla.", 415);
  }

  // Publicar: de «pending/» a «items/» (mismo nombre) y registrar.
  const finalPath = path.replace(/^pending\//, "items/");
  const finalPoster = poster ? poster.replace(/^pending\//, "items/") : null;
  const moved: string[] = [];
  for (const [from, to] of [[path, finalPath], ...(poster ? [[poster, finalPoster!]] : [])] as [string, string][]) {
    const m = await bucket.move(from, to);
    if (m.error) { await discard(moved); return fail("No pudimos guardar el archivo. Probá de nuevo.", 502); }
    moved.push(to);
  }
  const reg = await supabase.rpc("admin_add_gallery_item", {
    p_kind: kind, p_path: finalPath, p_poster: finalPoster as string, p_width: width, p_height: height, p_alt: alt, p_event: eventId as string,
  });
  if (reg.error || !reg.data) {
    await discard(moved);
    const status = reg.error?.code === "42501" ? 403 : 500;
    return json({ error: status === 403 ? messageFor("sin_permiso") : "No pudimos registrar el archivo. Probá de nuevo." }, status);
  }
  revalidateTag(GALLERY_TAG, { expire: 0 });
  return json({ ok: true, id: reg.data }, 201);
}
