// Líneas de .env.local que `stack:up` NO debe borrar al regenerar el archivo: cuentas de desarrollo y todo lo que carga la
// persona a mano (Google, Mercado Pago, datos de pago reales, correo con Resend). Lo generado por el script (alias de ejemplo,
// Mailpit) solo vale mientras nadie lo reemplace.
const KEEP = /^\s*(DEV|ADMIN|GOOGLE|MP|MERCADOPAGO|PAYMENT|MAIL|RESEND)_[A-Z0-9_]+\s*=/;
// Lo único que llega al contenedor: lo que `compose.yaml` le pasa y la app lee. Todo lo demás de .env.local (DEV_*, ADMIN_*, claves
// privadas de la persona, lo que se agregue mañana) se queda en el host: se permite por nombre, no se excluye por nombre.
const DOCKER_ALLOWED = /^(NEXT_PUBLIC_[A-Z0-9_]+|WEB_PORT|SUPABASE_URL_INTERNAL|SUPABASE_SECRET_KEY|PAYMENT_[A-Z0-9_]+|MAIL_[A-Z0-9_]+|MAILPIT_URL|RESEND_API_KEY|JOBS_SECRET|PROOF_RETENTION_DAYS|MERCADOPAGO_[A-Z0-9_]+|GOOGLE_[A-Z0-9_]+)=/;
const KEY = /^\s*([A-Z][A-Z0-9_]*)\s*=/;

const keyOf = (line) => line.match(KEY)?.[1] ?? null;

/** Líneas `CLAVE=valor` de un .env (sin comentarios ni vacías), con la ÚLTIMA aparición de cada clave. */
export function lastWins(text) {
  const byKey = new Map();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const key = keyOf(line);
    if (key) byKey.set(key, line);
  }
  return [...byKey.values()];
}

export function keptLines(text) {
  return lastWins(text.split(/\r?\n/).filter((l) => KEEP.test(l)).join("\n"));
}

/** Divide lo conservado: DEV_* y ADMIN_* son solo del host; el resto también lo necesita el contenedor. Genera la clave de cifrado si falta. */
export function envExtras(previous, newKey) {
  let kept = keptLines(previous);
  if (!kept.some((l) => /^GOOGLE_TOKEN_KEY\s*=\s*\S/.test(l))) {
    kept = [...kept.filter((l) => !/^GOOGLE_TOKEN_KEY\s*=/.test(l)), `GOOGLE_TOKEN_KEY=${newKey()}`];
  }
  return { local: kept, docker: kept.filter((l) => DOCKER_ALLOWED.test(l)) };
}

/** Quita de `generated` las líneas cuya clave ya viene en `kept`: lo cargado a mano manda sobre el valor de ejemplo. */
export function withoutOverridden(generated, kept) {
  const taken = new Set(kept.map(keyOf).filter(Boolean));
  return generated.filter((l) => !taken.has(keyOf(l)));
}

/**
 * `.env.docker` derivado de `.env.local`: el contenedor tiene que ver lo mismo que el host. Solo cambian las dos direcciones
 * que apuntan al host (Supabase y Mailpit pasan a `host.docker.internal`); solo se copian las variables permitidas (`DOCKER_ALLOWED`).
 */
export function dockerEnv(localText) {
  const toHost = (v) => v.replace(/\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/, "//host.docker.internal");
  const lines = lastWins(localText)
    .filter((l) => DOCKER_ALLOWED.test(l))
    .map((l) => (/^(SUPABASE_URL_INTERNAL|MAILPIT_URL)=/.test(l) ? l.replace(/=(.*)$/, (_, v) => `=${toHost(v)}`) : l));
  return ["# Derivado de .env.local por scripts/stack.mjs (npm run stack:sync-env). No editar a mano. No versionar.", ...lines].join("\n") + "\n";
}

/** El valor de una clave en un .env (última aparición) o `undefined`. */
export function envValue(text, name) {
  const line = lastWins(text).find((l) => keyOf(l) === name);
  return line ? line.slice(line.indexOf("=") + 1).trim() : undefined;
}
