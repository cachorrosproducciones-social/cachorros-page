/**
 * Sube el comprobante que la persona ya eligió (solo cuando hay que guardarlo). Las fotos se vuelven a codificar en el
 * dispositivo: pesan menos, pierden los metadatos y siempre llegan como un JPG completo, aunque sean WebP o enormes.
 */
const MAX_WIDTH = 1600;
const MAX_HEIGHT = 4000;

async function prepare(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WIDTH / image.width, MAX_HEIGHT / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
  return blob ? new File([blob], "comprobante.jpg", { type: "image/jpeg" }) : file;
}

export async function keepReceipt(code: string, file: File, operationId: string | undefined): Promise<boolean> {
  try {
    const form = new FormData();
    form.set("file", await prepare(file));
    if (operationId && /^[0-9A-Za-z._-]{4,40}$/.test(operationId)) form.set("operationId", operationId);
    return (await fetch(`/api/pedidos/${code}/comprobante`, { method: "POST", body: form })).ok;
  } catch {
    return false;
  }
}
