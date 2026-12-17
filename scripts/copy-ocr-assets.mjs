// Copia a public/ocr los archivos que tesseract.js carga en el navegador, para servirlos desde nuestro propio sitio
// (la política de seguridad no permite CDN). Se ejecuta solo antes de `npm run dev` y `npm run build`.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const modules = path.join(root, "node_modules");
const out = path.join(root, "public", "ocr");

mkdirSync(path.join(out, "core"), { recursive: true });
mkdirSync(path.join(out, "lang"), { recursive: true });
copyFileSync(path.join(modules, "tesseract.js", "dist", "worker.min.js"), path.join(out, "worker.min.js"));
const core = path.join(modules, "tesseract.js-core");
for (const file of readdirSync(core).filter((f) => f.endsWith("-lstm.wasm.js"))) copyFileSync(path.join(core, file), path.join(out, "core", file));
copyFileSync(path.join(modules, "@tesseract.js-data", "spa", "4.0.0_best_int", "spa.traineddata.gz"), path.join(out, "lang", "spa.traineddata.gz"));
console.log("Archivos de lectura de comprobantes copiados en public/ocr");
