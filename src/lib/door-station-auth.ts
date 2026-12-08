import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { clientKey } from "./rate-limit";
import { requestOrigin } from "./origin";
import { createAdminClient } from "./supabase/admin";

const COOKIE = "cachorros-door-session";
const SESSION_SECONDS = 12 * 60 * 60;

function derivePassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, Buffer.from(salt, "hex"), 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function hashDoorPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derivePassword(password, salt)).toString("hex")}`;
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function doorTokenHash() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token && /^[0-9a-f]{64}$/.test(token) ? digest(token) : null;
}

async function setDoorCookie(value: string, maxAge: number) {
  const secure = requestOrigin(await headers())?.startsWith("https://") ?? false;
  (await cookies()).set(COOKIE, value, { path: "/puerta", httpOnly: true, secure, sameSite: "lax", maxAge });
}

export async function signInDoorStation(password: string): Promise<"ok" | "invalid" | "limited"> {
  const db = createAdminClient();
  const ip = (await clientKey()).slice(0, 100);
  const limits = await Promise.all([
    db.rpc("rate_limit_hit", { p_key: `door-login:ip:${ip}`, p_limit: 6, p_window_seconds: 300 }),
    db.rpc("rate_limit_hit", { p_key: "door-login:global", p_limit: 24, p_window_seconds: 60 }),
  ]);
  if (limits.some(({ data }) => data !== true)) return "limited";

  const { data: stored } = await db.rpc("door_station_password");
  // Mantiene el costo de comprobación incluso si la estación todavía no está configurada.
  // Formato guardado: `<salt 16 bytes hex>:<scrypt 32 bytes hex>`. Si no coincide, se trata como no configurada.
  const parts = /^([0-9a-f]{32}):([0-9a-f]{64})$/.exec(stored ?? "");
  const salt = parts?.[1] ?? "0".repeat(32);
  const expected = parts?.[2] ?? "0".repeat(64);
  const candidate = await derivePassword(password, salt);
  if (!stored || !parts || !timingSafeEqual(candidate, Buffer.from(expected, "hex"))) return "invalid";

  const token = randomBytes(32).toString("hex");
  const { data: opened } = await db.rpc("open_door_station", { p_password_hash: stored, p_token_hash: digest(token) });
  if (opened !== true) return "invalid";

  await setDoorCookie(token, SESSION_SECONDS);
  return "ok";
}

export async function endDoorSession() {
  const token = await doorTokenHash();
  if (token) {
    const { error } = await createAdminClient().rpc("close_door_station", { p_token_hash: token });
    if (error) return false;
  }
  await setDoorCookie("", 0);
  return true;
}

export async function readDoorStation() {
  const token = await doorTokenHash();
  if (!token) return null;
  const { data, error } = await createAdminClient().rpc("read_door_station", { p_token_hash: token });
  if (error) throw new Error("No se pudo verificar la sesión de Puerta.");
  const row = data?.[0];
  return row ? {
    event: { id: row.id, code: row.code, title: row.title, starts_at: row.starts_at },
    entered: row.entered_n,
    active: row.total_n,
  } : null;
}
