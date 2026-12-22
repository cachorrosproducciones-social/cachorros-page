import "server-only";
import { unstable_cache } from "next/cache";
import { isDriveId } from "./drive/rules";
import { dimsOf, FOLDER_MIME, kindOf, matchEvent, MAX_FOLDERS, MAX_TOTAL, orderGroups, PER_FOLDER, type DriveFile, type DriveFolder, type EventRef, type Group } from "./gallery-drive-rules";
import type { GalleryItem } from "./gallery";
import { GALLERY_TAG } from "./gallery-shared";
import { createPublicClient } from "./supabase/server";

/**
 * La galería se lee de una carpeta PÚBLICA de Google Drive («cualquier persona con el enlace»), con una clave de API de solo lectura.
 * Nada de la galería se guarda en Supabase. La clave vive solo en el servidor y nunca aparece en una dirección que vea el navegador:
 * las fotos y los videos se sirven por /api/galeria/media/[id], que además solo entrega archivos que están en la lista de la galería.
 */
const API = "https://www.googleapis.com/drive/v3";
const FILE_FIELDS = "files(id,name,mimeType,createdTime,modifiedTime,imageMediaMetadata(width,height,rotation),videoMediaMetadata(width,height))";

export interface DriveGalleryConfig { key: string; folderId: string }

export function driveGalleryConfig(): DriveGalleryConfig | null {
  const key = process.env.GOOGLE_DRIVE_API_KEY, folderId = process.env.GOOGLE_DRIVE_GALLERY_FOLDER_ID;
  return key && folderId && isDriveId(folderId) ? { key, folderId } : null;
}

export const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;
export const fileUrl = (id: string) => `https://drive.google.com/file/d/${id}/view`;

/** Llamada a la API de Drive. El mensaje de error no incluye la dirección (lleva la clave). */
export async function driveCall<T>(cfg: DriveGalleryConfig, path: string, params: Record<string, string>): Promise<T> {
  const r = await fetch(`${API}${path}?${new URLSearchParams({ ...params, key: cfg.key })}`, { signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!r.ok) throw new Error(`Drive respondió ${r.status}`);
  return (await r.json()) as T;
}

const listFiles = (cfg: DriveGalleryConfig, parent: string) =>
  driveCall<{ files?: DriveFile[] }>(cfg, "/files", {
    q: `'${parent}' in parents and trashed = false and (mimeType contains 'image/' or mimeType contains 'video/')`,
    orderBy: "createdTime desc", pageSize: String(PER_FOLDER * 2), fields: FILE_FIELDS,
  }).then((d) => (d.files ?? []).filter((f) => kindOf(f.mimeType)).slice(0, PER_FOLDER));

export interface DriveGallery {
  items: GalleryItem[];
  folders: { id: string | null; name: string; eventTitle: string | null; shown: number }[];
}

const GENERIC_ALT = { image: "Foto de una noche de Cachorros", video: "Video de una noche de Cachorros" } as const;

async function readEvents(): Promise<(EventRef & { id: string })[]> {
  const { data } = await createPublicClient().from("agenda").select("id, title, slug, starts_at");
  return (data ?? []).filter((e) => e.id && e.title && e.slug && e.starts_at).map((e) => ({ id: e.id!, title: e.title!, slug: e.slug!, startsAt: e.starts_at! }));
}

/** Lee Drive: subcarpetas de la raíz (más nuevas primero) y, de cada una, sus piezas más recientes. Lanza si Drive no responde. */
async function readDriveGallery(): Promise<DriveGallery> {
  const cfg = driveGalleryConfig();
  if (!cfg) return { items: [], folders: [] };
  const [events, subs, loose] = await Promise.all([
    readEvents().catch(() => []),
    driveCall<{ files?: DriveFolder[] }>(cfg, "/files", { q: `'${cfg.folderId}' in parents and trashed = false and mimeType = '${FOLDER_MIME}'`, orderBy: "createdTime desc", pageSize: String(MAX_FOLDERS), fields: "files(id,name,createdTime)" }),
    listFiles(cfg, cfg.folderId),
  ]);
  const folders = subs.files ?? [];
  const lists = await Promise.all(folders.map((f) => listFiles(cfg, f.id)));
  const groups: Group[] = folders.map((folder, i) => ({ folder, event: matchEvent(folder.name, events), files: lists[i]! }));
  if (loose.length) groups.push({ folder: null, event: null, files: loose });

  const items: GalleryItem[] = [];
  const summary: DriveGallery["folders"] = [];
  for (const g of orderGroups(groups)) {
    summary.push({ id: g.folder?.id ?? null, name: g.folder?.name ?? "Suelto en la carpeta principal", eventTitle: g.event?.title ?? null, shown: g.files.length });
    for (const f of g.files) {
      const kind = kindOf(f.mimeType)!;
      const live = g.event ? events.find((e) => e.slug === g.event!.slug) : undefined;
      items.push({
        id: `drive-${f.id}`,
        kind,
        src: `/api/galeria/media/${f.id}?v=${encodeURIComponent(f.modifiedTime ?? "")}`,
        poster: kind === "video" ? `/api/galeria/media/${f.id}?thumb=1&v=${encodeURIComponent(f.modifiedTime ?? "")}` : null,
        ...dimsOf(f),
        alt: g.event ? `${GENERIC_ALT[kind]}: ${g.event.title}` : GENERIC_ALT[kind],
        event: live ? { title: live.title, slug: live.slug, startsAt: live.startsAt } : null,
        folder: g.folder?.name ?? null,
        driveId: f.id,
        folderUrl: folderUrl(g.folder?.id ?? cfg.folderId),
        fullUrl: fileUrl(f.id),
      });
    }
  }
  return { items: items.slice(0, MAX_TOTAL), folders: summary };
}

/** Caché corta compartida; el panel la invalida con «Actualizar ahora». Si Drive falla no se guarda nada y se reintenta. */
export const readDriveGalleryCached = unstable_cache(readDriveGallery, ["gallery-drive"], { revalidate: 300, tags: [GALLERY_TAG] });
