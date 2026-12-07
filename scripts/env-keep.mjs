// Líneas de .env.local que `stack:up` NO debe borrar al regenerar el archivo: cuentas de desarrollo y credenciales que carga la persona.
const KEEP = /^\s*(DEV|GOOGLE|MP|MERCADOPAGO)_[A-Z0-9_]+\s*=/;

export function keptLines(text) {
  return text.split(/\r?\n/).filter((l) => KEEP.test(l)).map((l) => l.trim());
}

/** Divide lo conservado: DEV_* es solo para el host; GOOGLE_/MP_ también las necesita el contenedor. Genera la clave de cifrado si falta. */
export function envExtras(previous, newKey) {
  let kept = keptLines(previous);
  if (!kept.some((l) => /^GOOGLE_TOKEN_KEY\s*=\s*\S/.test(l))) {
    kept = [...kept.filter((l) => !/^GOOGLE_TOKEN_KEY\s*=/.test(l)), `GOOGLE_TOKEN_KEY=${newKey()}`];
  }
  return { local: kept, docker: kept.filter((l) => !l.startsWith("DEV_")) };
}
