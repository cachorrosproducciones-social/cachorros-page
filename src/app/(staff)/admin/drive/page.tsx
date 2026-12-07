import type { Metadata } from "next";
import Link from "next/link";
import { DriveManager } from "@/components/drive-manager";
import { Icon } from "@/components/icons";
import { StaffPage } from "@/components/staff-page";
import { requireStaff } from "@/lib/auth";
import { getItem, listFolder, type DriveItem } from "@/lib/drive/google";
import { FOLDER_MIME, isDriveId, ROOT_FOLDER_NAME } from "@/lib/drive/rules";
import { driveSession } from "@/lib/drive/server";

export const metadata: Metadata = { title: "Producción · Archivos en Drive" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  sin_configurar: "Faltan las variables de Google en el servidor.",
  direccion: "Entrá al panel desde la misma dirección que figura en GOOGLE_REDIRECT_URI (por ejemplo http://localhost:3000, que no es lo mismo que 127.0.0.1) y volvé a conectar.",
  rechazado: "Cancelaste el permiso en Google.",
  estado: "El permiso venció o no coincide. Volvé a tocar «Conectar Drive».",
  permiso: "Faltó aceptar el permiso de Drive. Volvé a conectar y dejalo marcado.",
  sin_token: "Google no entregó el permiso permanente. Quitá el acceso de la app en tu cuenta de Google y volvé a conectar.",
  google: "Google no respondió bien. Revisá el ID, el secreto y que la API de Drive esté habilitada.",
  guardar: "No pudimos guardar el cambio. Probá de nuevo.",
};

function sizeText(bytes?: string) {
  const n = Number(bytes);
  if (!n) return "";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toLocaleString("es-AR", { maximumFractionDigits: 1 })} ${units[i]}`;
}

export default async function DrivePage({ searchParams }: { searchParams: Promise<{ carpeta?: string; pagina?: string; ok?: string; error?: string }> }) {
  await requireStaff("/admin/drive", ["admin"]);
  const q = await searchParams;
  const session = await driveSession().catch(() => null);

  let folder: DriveItem | null = null;
  let files: DriveItem[] = [];
  let next: string | undefined;
  if (session?.ok) {
    try {
      const id = isDriveId(q.carpeta) ? q.carpeta : session.rootId;
      folder = await getItem(session.access, id);
      const list = await listFolder(session.access, id, q.pagina?.slice(0, 2000));
      files = list.files;
      next = list.nextPageToken;
    } catch {
      folder = null;
    }
  }
  const isRoot = session?.ok && folder?.id === session.rootId;
  const parent = folder?.parents?.[0];

  return (
    <StaffPage current="drive" isAdmin title="Archivos en Drive" lead={<>Carpetas, fotos y videos guardados en el Google Drive de Cachorros. Desde acá solo se ve lo que creó este panel.</>} width="narrow">
        {q.error ? <div className="alert" role="alert"><Icon name="warn" /><div>{ERRORS[q.error] ?? "No se pudo completar."}</div></div> : null}
        {q.ok ? <div className="alert alert--soft" role="status"><Icon name="ok" /><div>{q.ok === "conectado" ? "Drive quedó conectado." : "Drive quedó desconectado. Tus archivos siguen en Drive."}</div></div> : null}

        {session === null ? <div className="alert" role="alert"><Icon name="warn" /><div>No pudimos consultar Google. Probá de nuevo en unos minutos.</div></div> : null}

        {session && !session.ok && session.reason === "sin_configurar" ? (
          <div className="card stack">
            <h2 className="h-ui">Falta configurar</h2>
            <p>El servidor no tiene estas variables: <strong style={{ overflowWrap: "anywhere" }}>{session.missing?.join(", ")}</strong>.</p>
            <p className="mute">Cargalas en <code>.env.local</code>, guardá el archivo y ejecutá <code>npm run stack:up</code>.</p>
          </div>
        ) : null}

        {session && !session.ok && session.reason !== "sin_configurar" ? (
          <div className="card stack">
            <h2 className="h-ui">{session.reason === "vencida" ? "Hay que volver a conectar" : "Drive sin conectar"}</h2>
            <p>Vas a entrar con la cuenta de Google de Cachorros y aceptar el permiso. El panel solo podrá ver y tocar lo que él mismo cree.</p>
            {/* Navegación completa (no <Link>): la ruta redirige a Google. */}
            <div className="tools"><a className="btn" href="/api/admin/drive/connect">Conectar Drive</a></div>
          </div>
        ) : null}

        {session?.ok ? (
          <>
            <div className="tools">
              <span className="mute">Conectado{session.email ? ` como ${session.email}` : ""}</span>
              <form action="/api/admin/drive/disconnect" method="post"><button type="submit" className="btn btn--ghost btn--sm">Desconectar</button></form>
            </div>
            {!folder ? (
              <div className="alert" role="alert"><Icon name="warn" /><div>No pudimos abrir esa carpeta. <Link href="/admin/drive" prefetch={false}>Volver a {ROOT_FOLDER_NAME}</Link></div></div>
            ) : (
              <>
                <section className="card stack" aria-labelledby="drv-actual">
                  <h2 id="drv-actual" className="h-ui">{folder.name}</h2>
                  {!isRoot ? <p><Link prefetch={false} href={parent && parent !== session.rootId ? `/admin/drive?carpeta=${parent}` : "/admin/drive"}>Subir un nivel</Link></p> : null}
                  {files.length ? (
                    <ul className="drv-list">
                      {files.map((f) => (
                        <li key={f.id}>
                          <Icon name={f.mimeType === FOLDER_MIME ? "folder" : f.mimeType.startsWith("video/") ? "cam" : "image"} width={22} height={22} />
                          {f.mimeType === FOLDER_MIME
                            ? <Link prefetch={false} href={`/admin/drive?carpeta=${f.id}`}>{f.name}</Link>
                            : <a href={f.webViewLink} target="_blank" rel="noopener noreferrer">{f.name}<span className="sr-only"> (se abre en Drive, en otra pestaña)</span></a>}
                          <span className="small mute">{sizeText(f.size)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mute">Esta carpeta está vacía.</p>}
                  {next ? <p><Link prefetch={false} href={`/admin/drive?carpeta=${folder.id}&pagina=${encodeURIComponent(next)}`}>Ver más</Link></p> : null}
                </section>
                <DriveManager key={folder.id} folderId={folder.id} />
              </>
            )}
          </>
        ) : null}
    </StaffPage>
  );
}
