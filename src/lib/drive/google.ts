import { FOLDER_MIME, ROOT_FOLDER_NAME } from "./rules";

/** Llamadas a Google (OAuth y Drive v3) con fetch. Solo servidor: reciben las credenciales por parámetro y nunca las registran. */
// Permiso completo: con `drive.file` Google oculta las carpetas que el panel no creó, y la carpeta de trabajo
// (GOOGLE_DRIVE_ROOT_FOLDER_ID) ya existía. El alcance real se limita en el servidor: solo se opera DENTRO de esa carpeta (ver `folderInside`).
export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const REVOKE = "https://oauth2.googleapis.com/revoke";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
const FIELDS = "id,name,mimeType,size,modifiedTime,webViewLink,parents";

export interface OAuthClient { clientId: string; clientSecret: string; redirectUri: string }
export interface DriveItem { id: string; name: string; mimeType: string; size?: string; modifiedTime?: string; webViewLink?: string; parents?: string[] }

export class DriveError extends Error {
  constructor(message: string, readonly status: number, readonly reason?: string) { super(message); }
}

export function authUrl(c: OAuthClient, state: string): string {
  const q = new URLSearchParams({ client_id: c.clientId, redirect_uri: c.redirectUri, response_type: "code", scope: DRIVE_SCOPE, access_type: "offline", prompt: "consent", state });
  return `${AUTH}?${q}`;
}

type Token = { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };

async function tokenCall(params: Record<string, string>): Promise<Token> {
  const r = await fetch(TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params), signal: AbortSignal.timeout(15_000), cache: "no-store" });
  const body = (await r.json().catch(() => ({}))) as Partial<Token> & { error?: string };
  if (!r.ok || !body.access_token) throw new DriveError("Google no entregó un token", r.status, body.error);
  return body as Token;
}

export const exchangeCode = (c: OAuthClient, code: string) =>
  tokenCall({ grant_type: "authorization_code", code, client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: c.redirectUri });

export const refreshAccess = (c: OAuthClient, refreshToken: string) =>
  tokenCall({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: c.clientId, client_secret: c.clientSecret });

export async function revoke(token: string): Promise<void> {
  await fetch(REVOKE, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }), signal: AbortSignal.timeout(10_000) });
}

async function api<T>(access: string, url: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${access}`, ...init.headers }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!r.ok) {
    const e = (await r.json().catch(() => ({}))) as { error?: { errors?: Array<{ reason?: string }> } };
    throw new DriveError("Drive rechazó el pedido", r.status, e.error?.errors?.[0]?.reason);
  }
  return (await r.json()) as T;
}

export const accountEmail = async (access: string) =>
  (await api<{ user?: { emailAddress?: string } }>(access, `${API}/about?fields=user(emailAddress)`)).user?.emailAddress ?? null;

export const getItem = (access: string, id: string) => api<DriveItem>(access, `${API}/files/${encodeURIComponent(id)}?fields=${FIELDS}`);

/**
 * Devuelve la carpeta `id` solo si es una carpeta y está dentro de `rootId` (o es la propia raíz); si no, null.
 * Es la barrera que impide crear, subir o listar fuera de la carpeta de trabajo: sube por los padres hasta encontrarla.
 */
export async function folderInside(access: string, rootId: string, id: string): Promise<DriveItem | null> {
  const start = await getItem(access, id).catch(() => null);
  if (!start || start.mimeType !== FOLDER_MIME) return null;
  let cur: DriveItem = start;
  for (let i = 0; i < 16; i++) {
    if (cur.id === rootId) return start;
    const parent = cur.parents?.[0];
    if (!parent) return null;
    if (parent === rootId) return start;
    const next: DriveItem | null = await getItem(access, parent).catch(() => null);
    if (!next) return null;
    cur = next;
  }
  return null;
}

export function listFolder(access: string, folderId: string, pageToken?: string) {
  const q = new URLSearchParams({ q: `'${folderId}' in parents and trashed = false`, fields: `nextPageToken,files(${FIELDS})`, orderBy: "folder,name_natural", pageSize: "100" });
  if (pageToken) q.set("pageToken", pageToken);
  return api<{ files: DriveItem[]; nextPageToken?: string }>(access, `${API}/files?${q}`);
}

export const createFolder = (access: string, name: string, parentId?: string) =>
  api<DriveItem>(access, `${API}/files?fields=${FIELDS}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parentId ? { parents: [parentId] } : {}) }),
  });

/** Reutiliza la carpeta raíz si la aplicación ya la había creado (con drive.file solo ve las propias). */
export async function ensureRootFolder(access: string): Promise<string> {
  const q = new URLSearchParams({ q: `name = '${ROOT_FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and 'root' in parents and trashed = false`, fields: "files(id)" });
  const found = await api<{ files: Array<{ id: string }> }>(access, `${API}/files?${q}`);
  return found.files[0]?.id ?? (await createFolder(access, ROOT_FOLDER_NAME)).id;
}

/** Abre una sesión de carga reanudable. El navegador sube DIRECTO a la URL devuelta; `origin` habilita su CORS. */
export async function startResumable(access: string, file: { name: string; mimeType: string; size: number; parentId: string }, origin: string): Promise<string> {
  const r = await fetch(`${UPLOAD}?uploadType=resumable&fields=${FIELDS}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": file.mimeType, "X-Upload-Content-Length": String(file.size), Origin: origin },
    body: JSON.stringify({ name: file.name, parents: [file.parentId] }),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const location = r.headers.get("location");
  if (!r.ok || !location) throw new DriveError("Drive no abrió la carga", r.status);
  return location;
}
