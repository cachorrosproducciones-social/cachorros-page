import "server-only";
import { createAdminClient } from "./supabase/admin";

/** Días después del evento durante los que se guardan sus comprobantes (decisión del propietario, 2026-12-15). */
const DEFAULT_DAYS = 30;
const BATCH = 100;
const MAX_BATCHES = 20;

/**
 * Borra los comprobantes (archivo y registro) de los eventos que terminaron hace más de 30 días. Nunca toca los de un evento
 * próximo o en curso: la base solo devuelve los de fechas pasadas (`claim_stale_proofs`, con un mínimo de 1 día).
 */
export async function purgeOldProofs(): Promise<{ deleted: number; days: number; error?: string }> {
  const days = Math.max(1, Number(process.env.PROOF_RETENTION_DAYS ?? DEFAULT_DAYS) || DEFAULT_DAYS);
  const admin = createAdminClient();
  let deleted = 0;
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const { data, error } = await admin.rpc("claim_stale_proofs", { p_days: days, p_limit: BATCH });
    if (error) return { deleted, days, error: "No se pudo leer la retención" };
    let done = 0;
    for (const p of data ?? []) {
      // Si el archivo no se pudo borrar, no se pierde el registro: se reintenta en la próxima corrida.
      const rm = await admin.storage.from("comprobantes").remove([p.storage_path]);
      if (rm.error) continue;
      const { error: failed } = await admin.rpc("delete_stale_proof", { p_proof_id: p.proof_id });
      if (!failed) done++;
    }
    deleted += done;
    if ((data?.length ?? 0) < BATCH || done === 0) break;
  }
  return { deleted, days };
}
