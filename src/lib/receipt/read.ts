import type { PSM } from "tesseract.js";
import { isIncomplete, mergeReceipts, parseReceipt, type ReceiptData } from "./parse";

/**
 * Lee un comprobante EN EL NAVEGADOR (el archivo no sale del dispositivo). Las librerías se cargan recién al elegirlo.
 * Imágenes: tesseract.js. PDF: texto incluido (unpdf) y, si es un escaneo, se dibuja la primera página y se lee como imagen.
 * Los archivos de tesseract se sirven desde nuestro propio sitio (`public/ocr`, ver scripts/copy-ocr-assets.mjs).
 */
export type Progress = (percent: number) => void;

/** La lectura óptica falla en capturas chicas: se amplían hasta este ancho antes de leer. */
const TARGET_WIDTH = 2000;
const MAX_UPSCALE = 4;
const MAX_HEIGHT = 5000;

async function prepare(blob: Blob): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(blob);
  const scale = Math.min(MAX_UPSCALE, TARGET_WIDTH / image.width, MAX_HEIGHT / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // los PNG con transparencia quedarían en negro
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

/**
 * Dos segmentaciones porque cada una pierde cosas distintas. Primero la automática: recupera los importes en letra grande
 * (Mercado Pago). La de bloque único lee mejor las filas «rótulo: valor» (algunos bancos) y corre solo si faltó algo.
 */
async function recognize(blob: Blob, progress: Progress): Promise<ReceiptData> {
  const { createWorker } = await import("tesseract.js");
  const base = `${window.location.origin}/ocr`;
  const worker = await createWorker("spa", 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: `${base}/core`,
    langPath: `${base}/lang`,
    workerBlobURL: false,
    logger: (m) => { if (m.status === "recognizing text") progress(40 + Math.round(m.progress * 60)); },
  });
  try {
    progress(40);
    const canvas = await prepare(blob);
    await worker.setParameters({ tessedit_pageseg_mode: "3" as PSM, user_defined_dpi: "300" }); // sin dpi, tesseract avisa en la consola
    const first = parseReceipt((await worker.recognize(canvas)).data.text);
    if (!isIncomplete(first)) return first;
    await worker.setParameters({ tessedit_pageseg_mode: "6" as PSM });
    return mergeReceipts(first, parseReceipt((await worker.recognize(canvas)).data.text));
  } finally {
    await worker.terminate();
  }
}

async function readPdf(file: File, progress: Progress): Promise<ReceiptData> {
  const { extractText, getDocumentProxy, renderPageAsImage } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: true });
  if (text.replace(/\s/g, "").length > 30) return parseReceipt(text);
  const png = await renderPageAsImage(pdf, 1, { scale: 2 });
  return recognize(new Blob([png as Uint8Array<ArrayBuffer>], { type: "image/png" }), progress);
}

export async function readReceipt(file: File, progress: Progress = () => {}): Promise<ReceiptData> {
  progress(10);
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const data = isPdf ? await readPdf(file, progress) : await recognize(file, progress);
  progress(100);
  return data;
}
