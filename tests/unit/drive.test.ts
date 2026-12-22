import { afterEach, describe, expect, it, vi } from "vitest";
import { open, seal } from "@/lib/drive/crypto";
import { authUrl, DRIVE_SCOPE, folderInside, startResumable } from "@/lib/drive/google";
import { checkUpload, cleanName, isDriveId, MAX_UPLOAD_BYTES } from "@/lib/drive/rules";
import { dockerEnv, envExtras, envValue, withoutOverridden } from "../../scripts/env-keep.mjs";

const client = { clientId: "id-de-prueba", clientSecret: "secreto-de-prueba", redirectUri: "http://localhost:3000/api/admin/drive/callback" };
afterEach(() => vi.unstubAllGlobals());

describe("cifrado del token", () => {
  it("se recupera solo con la misma clave y detecta alteraciones", () => {
    const sealed = seal("token-de-renovacion", "clave-a");
    expect(sealed).not.toContain("token-de-renovacion");
    expect(open(sealed, "clave-a")).toBe("token-de-renovacion");
    expect(() => open(sealed, "clave-b")).toThrow();
    const [v, iv, tag, data] = sealed.split(".");
    expect(() => open([v, iv, tag!.split("").reverse().join(""), data].join("."), "clave-a")).toThrow();
  });
});

describe("reglas de nombres y archivos", () => {
  it("rechaza nombres con barras o de control e ids raros", () => {
    expect(cleanName("  Noche 12-12  ")).toBe("Noche 12-12");
    for (const bad of ["", "a/b", "a\\b", "x\u0000", "n".repeat(121), 5]) expect(cleanName(bad)).toBeNull();
    expect(isDriveId("1AbcDEF_ghi-123")).toBe(true);
    for (const bad of ["x' or name contains '", "corto", "../../etc", null]) expect(isDriveId(bad)).toBe(false);
  });
  it("solo fotos y videos, con tamaño válido", () => {
    expect(checkUpload({ name: "a.mp4", mimeType: "video/mp4", size: 10 }).ok).toBe(true);
    expect(checkUpload({ name: "a.exe", mimeType: "application/x-msdownload", size: 10 }).ok).toBe(false);
    expect(checkUpload({ name: "a.svg", mimeType: "image/svg+xml", size: 10 }).ok).toBe(false);
    expect(checkUpload({ name: "a.mp4", mimeType: "video/mp4", size: 0 }).ok).toBe(false);
    expect(checkUpload({ name: "a.mp4", mimeType: "video/mp4", size: MAX_UPLOAD_BYTES + 1 }).ok).toBe(false);
  });
});

describe("pedidos a Google", () => {
  it("pide acceso permanente y el permiso de Drive (la carpeta de trabajo ya existía), sin enviar el secreto al navegador", () => {
    const url = new URL(authUrl(client, "estado-1"));
    expect(url.searchParams.get("scope")).toBe(DRIVE_SCOPE);
    expect(DRIVE_SCOPE).toBe("https://www.googleapis.com/auth/drive");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBe("estado-1");
    expect(url.toString()).not.toContain("secreto-de-prueba");
  });
  it("la carga reanudable declara tamaño, tipo, carpeta y origen del navegador", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200, headers: { location: "https://www.googleapis.com/upload/sesion-1" } }));
    vi.stubGlobal("fetch", fetchMock);
    const url = await startResumable("acceso", { name: "v.mp4", mimeType: "video/mp4", size: 123, parentId: "carpeta-1234567" }, "http://localhost:3000");
    expect(url).toBe("https://www.googleapis.com/upload/sesion-1");
    const [target, init] = fetchMock.mock.calls[0]!;
    expect(String(target)).toContain("uploadType=resumable");
    expect(init.headers).toMatchObject({ "X-Upload-Content-Length": "123", "X-Upload-Content-Type": "video/mp4", Origin: "http://localhost:3000" });
    expect(JSON.parse(init.body)).toEqual({ name: "v.mp4", parents: ["carpeta-1234567"] });
  });
});

describe("solo se opera dentro de la carpeta de trabajo", () => {
  const folder = (id: string, parent?: string, mimeType = "application/vnd.google-apps.folder") => ({ id, name: id, mimeType, parents: parent ? [parent] : undefined });
  const tree: Record<string, ReturnType<typeof folder>> = {
    RAIZ: folder("RAIZ", "PADRE-DE-RAIZ"),
    HIJA: folder("HIJA", "RAIZ"),
    NIETA: folder("NIETA", "HIJA"),
    AJENA: folder("AJENA", "OTRA-COSA"),
    "OTRA-COSA": folder("OTRA-COSA"),
    ARCHIVO: folder("ARCHIVO", "RAIZ", "video/mp4"),
  };
  const stub = () => vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const id = decodeURIComponent(new URL(url).pathname.split("/").pop()!);
    return tree[id] ? new Response(JSON.stringify(tree[id])) : new Response("{}", { status: 404 });
  }));
  it("acepta la raíz y sus descendientes; rechaza carpetas ajenas, archivos e ids inexistentes", async () => {
    stub();
    expect((await folderInside("a", "RAIZ", "RAIZ"))?.id).toBe("RAIZ");
    expect((await folderInside("a", "RAIZ", "NIETA"))?.id).toBe("NIETA");
    expect(await folderInside("a", "RAIZ", "AJENA")).toBeNull();
    expect(await folderInside("a", "RAIZ", "ARCHIVO")).toBeNull();
    expect(await folderInside("a", "RAIZ", "NO-EXISTE")).toBeNull();
  });
});

describe("stack:up conserva las credenciales", () => {
  const previous = "NEXT_PUBLIC_SITE_URL=x\r\nDEV_ADMIN_EMAIL=a@b.test\r\nGOOGLE_CLIENT_ID=abc\r\nGOOGLE_TOKEN_KEY=\r\nMP_ACCESS_TOKEN=zzz\r\nJOBS_SECRET=viejo\r\n";
  it("mantiene DEV_, GOOGLE_ y MP_; genera la clave una sola vez; DEV_ y MP_ no van al contenedor", () => {
    const first = envExtras(previous, () => "clave-nueva");
    expect(first.local).toEqual(["DEV_ADMIN_EMAIL=a@b.test", "GOOGLE_CLIENT_ID=abc", "MP_ACCESS_TOKEN=zzz", "GOOGLE_TOKEN_KEY=clave-nueva"]);
    // MP_* se conserva en el host pero compose.yaml no lo pasa al contenedor (solo MERCADOPAGO_*).
    expect(first.docker).toEqual(["GOOGLE_CLIENT_ID=abc", "GOOGLE_TOKEN_KEY=clave-nueva"]);
    expect(envExtras(first.local.join("\n"), () => "otra").local).toEqual(first.local);
  });

  it("conserva también los datos de pago reales y el correo (PAYMENT_, MAIL_, RESEND_), y la última aparición de cada clave manda", () => {
    const text = "ADMIN_USER=privado\nMAIL_ADAPTER=mailpit\nPAYMENT_ALIAS=ejemplo\nMAILPIT_URL=http://127.0.0.1:59324\nMAIL_ADAPTER=resend\nMAIL_FROM=no-reply@x.test\nRESEND_API_KEY=re_x\nPAYMENT_ALIAS=real.alias\nGOOGLE_TOKEN_KEY=k\n";
    const { local, docker } = envExtras(text, () => "nueva");
    expect(local).toEqual(["ADMIN_USER=privado", "MAIL_ADAPTER=resend", "PAYMENT_ALIAS=real.alias", "MAIL_FROM=no-reply@x.test", "RESEND_API_KEY=re_x", "GOOGLE_TOKEN_KEY=k"]);
    expect(docker).toEqual(local.filter((l) => !l.startsWith("ADMIN_")));
    // Lo generado de ejemplo no pisa lo cargado a mano.
    expect(withoutOverridden(["PAYMENT_ALIAS=cachorros.demo", "MAIL_ADAPTER=mailpit", "JOBS_SECRET=a"], local)).toEqual(["JOBS_SECRET=a"]);
  });
});

describe("el contenedor ve lo mismo que el host (.env.docker derivado de .env.local)", () => {
  const local = "# c\r\nSUPABASE_URL_INTERNAL=http://127.0.0.1:59321\r\nMAILPIT_URL=http://127.0.0.1:59324\r\nMAIL_ADAPTER=mailpit\r\nMAIL_ADAPTER=resend\r\nPAYMENT_ALIAS=real.alias\r\nDEV_ADMIN_PASSWORD=secreta\r\nADMIN_USER=privado\r\nADMIN_PASSWORD=privada\r\nOTRA_CLAVE_PRIVADA=x\r\nNEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000\r\nMERCADOPAGO_AUTO_CONFIRM=on\r\n";
  it("solo cambian las direcciones al host; DEV_* se omite y las claves repetidas se resuelven igual que en el host", () => {
    const docker = dockerEnv(local);
    expect(docker).toContain("SUPABASE_URL_INTERNAL=http://host.docker.internal:59321\n");
    expect(docker).toContain("MAILPIT_URL=http://host.docker.internal:59324\n");
    expect(docker).toContain("MAIL_ADAPTER=resend\n");
    expect(docker).not.toContain("MAIL_ADAPTER=mailpit");
    expect(docker).not.toContain("DEV_");
    for (const privada of ["ADMIN_USER", "ADMIN_PASSWORD", "OTRA_CLAVE_PRIVADA"]) expect(docker).not.toContain(privada);
    expect(docker).toContain("NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000\n");
    for (const k of ["PAYMENT_ALIAS", "MERCADOPAGO_AUTO_CONFIRM"]) expect(envValue(docker, k)).toBe(envValue(local, k));
  });
});
