"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { messageFor } from "@/lib/orders";
import { SITE_TAG } from "@/lib/site-settings";
import { THEME_IDS } from "@/lib/themes";
import { createAdminClient } from "@/lib/supabase/admin";
import { slideAltOrDefault } from "@/lib/media-alt";
import { getStaffUser } from "@/lib/supabase/server";

/**
 * Edición del sitio (contacto, redes, portada, tema, imágenes). Se escribe con la SESIÓN de quien administra: la base
 * comprueba que sea admin dentro de la función (public.update_site_settings) y deja el cambio auditado. Esta capa valida
 * el formato para dar mensajes claros; la base es la autoridad final.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const optional = (max: number) => z.string().trim().max(max);
const net = (host: RegExp, label: string, example: string) => optional(200).refine((v) => v === "" || (/^https:\/\//i.test(v) && host.test(v)), `${label}: pegá la dirección completa, que empiece con https:// (por ejemplo ${example}).`);

const contactInput = z.object({
  whatsappNumber: z.string().trim().transform((v) => v.replace(/\D/g, "")).refine((v) => /^\d{10,15}$/.test(v), "WhatsApp: escribí el número completo con código de país (por ejemplo +54 9 3547 56-4055)."),
  whatsappMessage: z.string().trim().min(1, "El mensaje inicial de WhatsApp no puede quedar vacío.").max(200, "El mensaje de WhatsApp admite hasta 200 caracteres."),
  contactEmail: optional(120).refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Correo: escribí una dirección válida (nombre@dominio.com)."),
  contactPhone: optional(40).refine((v) => v === "" || v.length >= 5, "Teléfono: escribí el número completo."),
  contactAddress: optional(160).refine((v) => v === "" || v.length >= 3, "Dirección: escribí al menos 3 caracteres."),
  instagramUrl: net(/^https:\/\/(www\.)?instagram\.com\//i, "Instagram", "https://www.instagram.com/tu_cuenta/"),
  facebookUrl: net(/^https:\/\/(www\.|m\.)?(facebook\.com|fb\.com)\//i, "Facebook", "https://www.facebook.com/tu_pagina"),
  tiktokUrl: net(/^https:\/\/(www\.)?tiktok\.com\//i, "TikTok", "https://www.tiktok.com/@tu_cuenta"),
  youtubeUrl: net(/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i, "YouTube", "https://www.youtube.com/@tu_canal"),
});

const heroInput = z.object({
  heroTitle: z.string().trim().min(5, "El título necesita al menos 5 caracteres.").max(120, "El título admite hasta 120 caracteres."),
  heroSubtitle: z.string().trim().max(200, "La bajada admite hasta 200 caracteres."),
});
const heroAltInput = z.object({ heroAlt: z.string().trim().min(3, "Describí la foto en al menos 3 caracteres (la leen los lectores de pantalla).").max(160, "La descripción admite hasta 160 caracteres.") });

const themeInput = z.object({ theme: z.enum(THEME_IDS) });

/** Traduce el error de la base a algo que la persona pueda corregir. */
function failure(error: { code?: string; message?: string } | null): { ok: false; error: string } {
  if (error?.code === "42501") return { ok: false, error: messageFor("sin_permiso") };
  if (error?.code === "23514" || error?.code === "23502") {
    const m = /site_settings_(\w+?)_check|"(\w+)"/.exec(error.message ?? "");
    return { ok: false, error: `Revisá el dato${m?.[1] || m?.[2] ? ` «${m[1] ?? m[2]}»` : ""}: no cumple el formato permitido.` };
  }
  return { ok: false, error: messageFor(error?.message) };
}

async function save(patch: Record<string, string>): Promise<Result> {
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { error } = await supabase.rpc("update_site_settings", { p_patch: patch });
  if (error) return failure(error);
  updateTag(SITE_TAG); // el sitio público refleja el cambio al instante
  return { ok: true };
}

export async function saveContactAction(raw: unknown): Promise<Result> {
  const p = contactInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? messageFor("datos_invalidos") };
  const d = p.data;
  return save({
    whatsapp_number: d.whatsappNumber, whatsapp_message: d.whatsappMessage, contact_email: d.contactEmail, contact_phone: d.contactPhone, contact_address: d.contactAddress,
    instagram_url: d.instagramUrl, facebook_url: d.facebookUrl, tiktok_url: d.tiktokUrl, youtube_url: d.youtubeUrl,
  });
}

export async function saveHeroAction(raw: unknown): Promise<Result> {
  const p = heroInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? messageFor("datos_invalidos") };
  return save({ hero_title: p.data.heroTitle, hero_subtitle: p.data.heroSubtitle });
}

export async function saveThemeAction(raw: unknown): Promise<Result> {
  const p = themeInput.safeParse(raw);
  if (!p.success) return { ok: false, error: "Elegí uno de los temas de la lista." };
  return save({ theme: p.data.theme });
}

/* ---------------------------------------------------------- Carrusel de la portada (hasta 3 imágenes) */
const slidePos = z.number().int().min(1).max(3);

/** Corrige la descripción de una imagen del carrusel sin subir otra. */
export async function saveSlideAltAction(position: number, alt: string): Promise<Result> {
  // La descripción es opcional: vacía se guarda la genérica (la base exige un texto).
  const p = z.object({ position: slidePos, alt: heroAltInput.shape.heroAlt }).safeParse({ position, alt: slideAltOrDefault(alt) });
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { error } = await supabase.rpc("admin_set_hero_slide_alt", { p_position: p.data.position, p_alt: p.data.alt });
  if (error) return failure(error);
  updateTag(SITE_TAG);
  return { ok: true };
}

/** Cambia el orden: sube (-1) o baja (+1) una imagen un lugar. */
export async function moveSlideAction(position: number, delta: -1 | 1): Promise<Result> {
  const p = z.object({ position: slidePos, delta: z.union([z.literal(-1), z.literal(1)]) }).safeParse({ position, delta });
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { error } = await supabase.rpc("admin_move_hero_slide", { p_position: p.data.position, p_delta: p.data.delta });
  if (error) return failure(error);
  updateTag(SITE_TAG);
  return { ok: true };
}

/** Quita una imagen del carrusel (la base impide dejar la portada sin ninguna) y, si era una subida, la borra del bucket. */
export async function removeSlideAction(position: number): Promise<Result> {
  const p = slidePos.safeParse(position);
  if (!p.success) return { ok: false, error: messageFor("datos_invalidos") };
  const { supabase, user } = await getStaffUser();
  if (!user) return { ok: false, error: messageFor("sin_permiso") };
  const { data: old, error } = await supabase.rpc("admin_remove_hero_slide", { p_position: p.data });
  if (error) return failure(error);
  updateTag(SITE_TAG);
  if (old && !old.startsWith("/")) {
    try { // ya no se muestra: se borra el registro y el archivo. Si falla, queda sin uso y no afecta al sitio.
      const { data: row } = await supabase.from("site_media").select("id").eq("path", old).maybeSingle();
      if (row) { const { data: removed } = await supabase.rpc("admin_delete_media", { p_id: row.id }); if (removed) await createAdminClient().storage.from("site-media").remove([removed]); }
    } catch { /* sin efecto visible */ }
  }
  return { ok: true };
}
