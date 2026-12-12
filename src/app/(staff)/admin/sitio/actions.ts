"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { messageFor } from "@/lib/orders";
import { SITE_TAG } from "@/lib/site-settings";
import { deriveAccent, isHexColor, MIN_OPACITY } from "@/lib/themes";
import { getStaffUser } from "@/lib/supabase/server";

/**
 * Edición del sitio (contacto, redes, portada, color de acento, imágenes). Se escribe con la SESIÓN de quien administra: la base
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
  footerTagline: z.string().trim().max(160, "La frase del pie admite hasta 160 caracteres.").optional(),
  instagramUrl: net(/^https:\/\/(www\.)?instagram\.com\//i, "Instagram", "https://www.instagram.com/tu_cuenta/"),
  facebookUrl: net(/^https:\/\/(www\.|m\.)?(facebook\.com|fb\.com)\//i, "Facebook", "https://www.facebook.com/tu_pagina"),
  tiktokUrl: net(/^https:\/\/(www\.)?tiktok\.com\//i, "TikTok", "https://www.tiktok.com/@tu_cuenta"),
  youtubeUrl: net(/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i, "YouTube", "https://www.youtube.com/@tu_canal"),
});

const heroInput = z.object({
  heroTitle: z.string().trim().min(5, "El título necesita al menos 5 caracteres.").max(120, "El título admite hasta 120 caracteres."),
  heroSubtitle: z.string().trim().max(200, "La bajada admite hasta 200 caracteres."),
});

const accentInput = z.object({
  color: z.string().trim().toLowerCase().refine(isHexColor, "El color tiene que ser un código como #ff5b2e."),
  opacity: z.number().int().min(MIN_OPACITY, `La transparencia no puede dejar el color por debajo del ${MIN_OPACITY} %.`).max(100),
});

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
    ...(d.footerTagline === undefined ? {} : { footer_tagline: d.footerTagline }),
    instagram_url: d.instagramUrl, facebook_url: d.facebookUrl, tiktok_url: d.tiktokUrl, youtube_url: d.youtubeUrl,
  });
}

export async function saveHeroAction(raw: unknown): Promise<Result> {
  const p = heroInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? messageFor("datos_invalidos") };
  return save({ hero_title: p.data.heroTitle, hero_subtitle: p.data.heroSubtitle });
}

/** Guarda el color de acento. Se rechaza si la tinta de los botones no se lee sobre él (contraste AA), con o sin transparencia. */
export async function saveAccentAction(raw: unknown): Promise<Result> {
  const p = accentInput.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? messageFor("datos_invalidos") };
  if (!deriveAccent(p.data.color, p.data.opacity).ok) return { ok: false, error: "Ese color es demasiado oscuro: el texto de los botones no se leería. Subí la luminosidad o la opacidad." };
  return save({ accent_color: p.data.color, accent_opacity: String(p.data.opacity) });
}

/** Vuelve al acento base de la marca. */
export async function resetAccentAction(): Promise<Result> {
  return save({ accent_color: "", accent_opacity: "100" });
}
