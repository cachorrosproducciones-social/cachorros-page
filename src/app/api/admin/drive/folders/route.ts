import type { NextRequest } from "next/server";
import { createFolder, folderInside } from "@/lib/drive/google";
import { adminOnly, json } from "@/lib/drive/guard";
import { cleanName, isDriveId } from "@/lib/drive/rules";
import { driveLog, driveSession } from "@/lib/drive/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const who = await adminOnly(request, "folder");
  if ("response" in who) return who.response;
  const body = (await request.json().catch(() => null)) as { name?: unknown; parentId?: unknown } | null;
  const name = cleanName(body?.name);
  if (!name) return json({ error: "Escribí un nombre de carpeta (hasta 120 caracteres, sin barras)." }, 400);
  const parentId = body?.parentId;
  if (!isDriveId(parentId)) return json({ error: "No sabemos dónde crear la carpeta." }, 400);
  try {
    const session = await driveSession();
    if (!session.ok) return json({ error: "Drive no está conectado." }, 409);
    if (!(await folderInside(session.access, session.rootId, parentId))) return json({ error: "Esa carpeta no está dentro de la carpeta de trabajo." }, 403);
    const folder = await createFolder(session.access, name, parentId);
    await driveLog(who.userId, "drive_carpeta_creada", { nombre: name });
    return json({ ok: true, id: folder.id }, 201);
  } catch {
    return json({ error: "Drive no pudo crear la carpeta. Probá de nuevo." }, 502);
  }
}
