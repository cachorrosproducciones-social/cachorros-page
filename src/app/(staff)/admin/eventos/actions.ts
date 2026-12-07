"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { CATALOG_TAG } from "@/lib/catalog";
import { cordobaLocalToIso, parseArsToCents } from "@/lib/format";
import { messageFor } from "@/lib/orders";
import { getStaffUser } from "@/lib/supabase/server";

/**
 * Gestión de eventos (REQ-08). Se escribe con la SESIÓN de quien administra: la RLS de la base decide si puede
 * (solo el rol admin). Esta capa valida formato y traduce errores; no tiene privilegios propios.
 */

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug").max(80);
const eventInput = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2).max(140),
  slug,
  summary: z.string().trim().max(600),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  venueId: z.uuid(),
  status: z.enum(["draft", "published", "cancelled", "finished"]),
  salesPaused: z.boolean(),
});

function failure(error: { code?: string; message?: string } | null): { ok: false; error: string } {
  if (error?.code === "23505") return { ok: false, error: messageFor("slug_repetido") };
  if (error?.code === "42501") return { ok: false, error: messageFor("sin_permiso") };
  return { ok: false, error: messageFor(error?.message) };
}

export async function saveEventAction(raw: unknown): Promise<Result<{ id: string }>> {
  const parsed = eventInput.safeParse(raw);
  const iso = parsed.success ? cordobaLocalToIso(parsed.data.startsAt) : null;
  if (!parsed.success || !iso) return { ok: false, error: messageFor("datos_invalidos") };
  const d = parsed.data;

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  // Publicar exige al menos una tanda con cupo.
  if (d.id && d.status === "published") {
    const { data: batches } = await supabase.from("ticket_batches").select("id, quota, ticket_types!inner(event_id)").eq("ticket_types.event_id", d.id).gt("quota", 0).limit(1);
    if (!batches?.length) return { ok: false, error: messageFor("sin_tandas") };
  }

  const row = { title: d.title, slug: d.slug, summary: d.summary, starts_at: iso, venue_id: d.venueId, status: d.status, sales_paused: d.salesPaused };
  if (d.id) {
    const { data, error } = await supabase.from("events").update(row).eq("id", d.id).select("id").maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, error: messageFor("sin_permiso") }; // RLS: 0 filas = sin permiso
    updateTag(CATALOG_TAG);
    return { ok: true, id: data.id };
  }
  if (d.status === "published") return { ok: false, error: messageFor("sin_tandas") }; // un evento nuevo nace como borrador
  const { data, error } = await supabase.from("events").insert(row).select("id").single();
  if (error) return failure(error);
  await supabase.from("ticket_types").insert({ event_id: data.id, name: "General", description: "Pista y barra" });
  updateTag(CATALOG_TAG);
  return { ok: true, id: data.id };
}

const batchInput = z.object({
  eventId: z.uuid(),
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(80),
  price: z.string().max(30),
  quota: z.number().int().min(0).max(100000),
  salesStart: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).or(z.literal("")),
  salesEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).or(z.literal("")),
});

export async function saveBatchAction(raw: unknown): Promise<Result> {
  const parsed = batchInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: messageFor("datos_invalidos") };
  const d = parsed.data;
  const cents = d.price.trim() === "0" ? 0 : parseArsToCents(d.price);
  const start = d.salesStart ? cordobaLocalToIso(d.salesStart) : null;
  const end = d.salesEnd ? cordobaLocalToIso(d.salesEnd) : null;
  if (cents === null || (d.salesStart && !start) || (d.salesEnd && !end) || (start && end && end <= start)) return { ok: false, error: messageFor("datos_invalidos") };

  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };

  const row = { name: d.name, price_cents: cents, quota: d.quota, sales_start: start, sales_end: end };
  if (d.id) {
    const { data, error } = await supabase.from("ticket_batches").update(row).eq("id", d.id).select("id").maybeSingle();
    if (error) return failure(error);
    if (!data) return { ok: false, error: messageFor("sin_permiso") };
    updateTag(CATALOG_TAG);
    return { ok: true };
  }
  const { data: type } = await supabase.from("ticket_types").select("id").eq("event_id", d.eventId).order("position").limit(1).maybeSingle();
  if (!type) return { ok: false, error: messageFor("datos_invalidos") };
  const { error } = await supabase.from("ticket_batches").insert({ ...row, ticket_type_id: type.id });
  if (error) return failure(error);
  updateTag(CATALOG_TAG);
  return { ok: true };
}

export async function deleteBatchAction(id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data, error } = await supabase.from("ticket_batches").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.code === "23503" ? messageFor("tanda_con_pedidos") : messageFor(error.message) };
  if (!data) return { ok: false, error: messageFor("sin_permiso") };
  updateTag(CATALOG_TAG);
  return { ok: true };
}
