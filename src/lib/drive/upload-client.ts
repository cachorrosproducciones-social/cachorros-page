import { CHUNK_BYTES } from "./rules";

/** Carga reanudable desde el navegador hacia la URL de sesión que entregó nuestro servidor. */

/** Un pedido a la sesión. Resuelve con el byte desde el que hay que seguir (el total cuando terminó). */
function put(url: string, range: string, body: Blob | null, total: number, onSent?: (n: number) => void): Promise<number> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Range", range);
    if (onSent) x.upload.onprogress = (e) => onSent(e.loaded);
    x.onload = () => {
      if (x.status === 200 || x.status === 201) return resolve(total);
      if (x.status !== 308) return reject(new Error("Drive rechazó el archivo."));
      const last = x.getResponseHeader("Range")?.split("-")[1]; // sin cabecera = todavía no recibió nada
      resolve(last ? Number(last) + 1 : 0);
    };
    x.onerror = () => reject(new Error("Se cortó la conexión."));
    x.send(body);
  });
}

/** Sube por tramos. Ante un corte pregunta a Google cuánto llegó y sigue desde ahí; se rinde al cuarto fallo seguido. */
export async function uploadResumable(url: string, file: Blob, onBytes: (n: number) => void, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))) {
  let offset = 0;
  let confirmed = 0; // lo más lejos que llegó: solo avanzar de acá cuenta como progreso
  let failures = 0;
  while (offset < file.size) {
    try {
      const start = offset;
      const end = Math.min(start + CHUNK_BYTES, file.size);
      offset = await put(url, `bytes ${start}-${end - 1}/${file.size}`, file.slice(start, end), file.size, (n) => onBytes(start + n));
      if (offset <= confirmed) throw new Error("Drive no confirmó el avance.");
      confirmed = offset;
      failures = 0;
    } catch (e) {
      if (++failures > 3) throw e;
      await wait(1500 * failures);
      offset = await put(url, `bytes */${file.size}`, null, file.size).catch(() => offset);
    }
  }
}
