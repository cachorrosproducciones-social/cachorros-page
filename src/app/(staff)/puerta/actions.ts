"use server";

import { z } from "zod";
import { doorTokenHash, signInDoorStation } from "@/lib/door-station-auth";
import { messageFor } from "@/lib/orders";
import { createAdminClient } from "@/lib/supabase/admin";
import { allow } from "@/lib/rate-limit";
import { getStaffUser } from "@/lib/supabase/server";

export type Outcome = "aceptado" | "ya_usado" | "invalido" | "anulado" | "evento_incorrecto";
export type ScanResponse =
  | { ok: true; outcome: Outcome; firstScannedAt: string | null; seq: number | null; total: number | null; typeName: string | null; entered: number; active: number }
  | { ok: false; error: string };

export async function loginDoorAction(password: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = z.string().min(1).max(128).safeParse(password);
  const result = parsed.success ? await signInDoorStation(parsed.data) : "invalid";
  if (result === "ok") return { ok: true };
  return {
    ok: false,
    error: result === "limited" ? "Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo." : "Los datos no coinciden con una cuenta del personal.",
  };
}

const input = z.object({ eventId: z.uuid(), code: z.string().max(120) });

/**
 * Valida un QR en servidor: operador, evento, estado y vigencia, y marca el ingreso en una operación atómica de Postgres.
 * El índice único parcial sobre scans garantiza UN solo ingreso aceptado aunque dos escáneres lean el mismo código a la vez.
 */
export async function validateAction(raw: unknown): Promise<ScanResponse> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Código inválido." };
  const { supabase, user } = await getStaffUser();
  if (!user) {
    const token = await doorTokenHash();
    if (!token) return { ok: false, error: messageFor("sin_permiso") };
    if (!(await allow("scan:door-station", 120, 60_000))) return { ok: false, error: "Demasiadas lecturas seguidas. Esperá un momento." };
    const { data, error } = await createAdminClient().rpc("scan_door_station", {
      p_token_hash: token,
      p_event_id: parsed.data.eventId,
      p_code: parsed.data.code,
    });
    const row = data?.[0];
    if (error || !row) return { ok: false, error: messageFor(error?.message) };
    return { ok: true, outcome: row.outcome, firstScannedAt: row.first_scanned_at, seq: row.ticket_seq, total: row.ticket_total, typeName: row.type_name, entered: row.entered_n, active: row.total_n };
  }
  if (!(await allow(`scan:${user.id}`, 120, 60_000))) return { ok: false, error: "Demasiadas lecturas seguidas. Esperá un momento." };

  const { data, error } = await supabase.rpc("validate_ticket", { p_event_id: parsed.data.eventId, p_code: parsed.data.code });
  const row = data?.[0];
  if (error || !row) return { ok: false, error: messageFor(error?.message) };
  const { data: stats } = await supabase.rpc("door_stats", { p_event_id: parsed.data.eventId });
  return { ok: true, outcome: row.outcome, firstScannedAt: row.first_scanned_at, seq: row.ticket_seq, total: row.ticket_total, typeName: row.type_name, entered: stats?.[0]?.entered_n ?? 0, active: stats?.[0]?.total_n ?? 0 };
}
