import type { NextRequest } from "next/server";
import { folderInside, startResumable } from "@/lib/drive/google";
import { adminOnly, json, originOf } from "@/lib/drive/guard";
import { checkUpload, isDriveId } from "@/lib/drive/rules";
import { driveLog, driveSession } from "@/lib/drive/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Autoriza UNA carga: el servidor abre la sesión en Drive y el navegador sube el archivo directo a Google (no pasa por acá). */
export async function POST(request: NextRequest) {
  const who = await adminOnly(request, "upload");
  if ("response" in who) return who.response;
  const body = (await request.json().catch(() => null)) as { name?: unknown; mimeType?: unknown; size?: unknown; parentId?: unknown } | null;
  const check = checkUpload(body ?? {});
  if (!check.ok) return json({ error: check.error }, 400);
  const parentId = body?.parentId;
  if (!isDriveId(parentId)) return json({ error: "No sabemos en qué carpeta subir." }, 400);
  try {
    const session = await driveSession();
    if (!session.ok) return json({ error: "Drive no está conectado." }, 409);
    // Nada suelto en la carpeta principal: todo va dentro de una carpeta de evento.
    if (parentId === session.rootId) return json({ error: "Elegí una carpeta de evento para guardar los archivos." }, 400);
    if (!(await folderInside(session.access, session.rootId, parentId))) return json({ error: "Esa carpeta no está dentro de la carpeta de trabajo." }, 403);
    const uploadUrl = await startResumable(session.access, { name: check.name, mimeType: check.mimeType, size: check.size, parentId }, originOf(request));
    await driveLog(who.userId, "drive_subida_iniciada", { nombre: check.name, bytes: check.size });
    return json({ ok: true, uploadUrl }, 201);
  } catch {
    return json({ error: "Drive no aceptó la subida. Probá de nuevo." }, 502);
  }
}
