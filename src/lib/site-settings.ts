import "server-only";
import { unstable_cache } from "next/cache";
import { HERO_MEDIA_BUCKET, heroMediaPaths } from "./hero-media";
import { DEFAULT_ACCENT, DEFAULT_OPACITY, isHexColor, isOpacity } from "./themes";
import { createPublicClient } from "./supabase/server";

/** Ajustes públicos del sitio que edita el administrador (contacto, redes, portada, color de acento). Sin datos secretos. */
export interface SiteSettings {
  whatsappNumber: string;
  whatsappMessage: string;
  contactEmail: string | null;
  contactPhone: string | null;
  contactAddress: string | null;
  footerTagline: string;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
  youtubeUrl: string | null;
  heroVideoId: string | null;
  heroImage: string;
  heroAlt: string;
  heroTitle: string;
  heroSubtitle: string;
  accentColor: string;
  accentOpacity: number;
}

export const SITE_TAG = "site-settings";

/** Valores de respaldo: el sitio nunca se rompe si la base no responde (y son los de la instalación inicial). */
export const DEFAULT_SETTINGS: SiteSettings = {
  whatsappNumber: "5493547564055",
  whatsappMessage: "Hola Cachorros, quería hacerles una consulta.",
  contactEmail: null,
  contactPhone: null,
  contactAddress: null,
  footerTagline: "Salsa y bachata para encontrarnos en la pista. Córdoba, Argentina.",
  instagramUrl: "https://www.instagram.com/cachorros.producciones/",
  facebookUrl: null,
  tiktokUrl: null,
  youtubeUrl: null,
  heroVideoId: null,
  heroImage: "/media/pista-02.jpg",
  heroAlt: "Pareja bailando en una pista (foto ilustrativa)",
  heroTitle: "La unión hace la fiesta",
  heroSubtitle: "",
  accentColor: DEFAULT_ACCENT,
  accentOpacity: DEFAULT_OPACITY,
};

async function readSettings(): Promise<SiteSettings> {
  const { data, error } = await createPublicClient().from("site_settings").select("whatsapp_number, whatsapp_message, contact_email, contact_phone, contact_address, footer_tagline, instagram_url, facebook_url, tiktok_url, youtube_url, hero_video_id, hero_image, hero_alt, hero_title, hero_subtitle, accent_color, accent_opacity, updated_at").maybeSingle();
  if (error || !data) return DEFAULT_SETTINGS;
  return {
    whatsappNumber: data.whatsapp_number,
    whatsappMessage: data.whatsapp_message,
    contactEmail: data.contact_email,
    contactPhone: data.contact_phone,
    contactAddress: data.contact_address,
    footerTagline: data.footer_tagline,
    instagramUrl: data.instagram_url,
    facebookUrl: data.facebook_url,
    tiktokUrl: data.tiktok_url,
    youtubeUrl: data.youtube_url,
    heroVideoId: data.hero_video_id,
    heroImage: data.hero_image,
    heroAlt: data.hero_alt,
    heroTitle: data.hero_title,
    heroSubtitle: data.hero_subtitle,
    accentColor: isHexColor(data.accent_color) ? data.accent_color : DEFAULT_ACCENT,
    accentOpacity: isOpacity(data.accent_opacity) ? data.accent_opacity : DEFAULT_OPACITY,
  };
}

/** Caché corta compartida; el panel la invalida al instante al guardar (updateTag). Ante un error devuelve los valores de respaldo. */
export const getSiteSettings = unstable_cache(async () => readSettings().catch(() => DEFAULT_SETTINGS), ["site-settings"], { revalidate: 30, tags: [SITE_TAG] });

/** Una imagen del carrusel de la portada, ya resuelta a su dirección pública. */
export interface HeroSlide { position: number; src: string; alt: string }

const FALLBACK_SLIDES = (s: SiteSettings): HeroSlide[] => [{ position: 1, src: mediaUrl(s.heroImage), alt: s.heroAlt }];

/** Imágenes del carrusel (hasta 3, en orden). Sin base o sin filas, usa la imagen de portada de los ajustes: la portada nunca queda vacía. */
async function readHeroSlides(): Promise<HeroSlide[]> {
  const { data, error } = await createPublicClient().from("hero_slides").select("position, image_path, alt").order("position").limit(3);
  if (error || !data?.length) return FALLBACK_SLIDES(await readSettings().catch(() => DEFAULT_SETTINGS));
  return data.map((r) => ({ position: r.position, src: mediaUrl(r.image_path), alt: r.alt }));
}

/** Misma caché e invalidación que los ajustes (SITE_TAG): el panel la refresca al instante al cambiar una imagen. */
export const getHeroSlides = unstable_cache(async () => readHeroSlides().catch(() => FALLBACK_SLIDES(DEFAULT_SETTINGS)), ["hero-slides"], { revalidate: 30, tags: [SITE_TAG] });

/** Dirección pública de una imagen: las incluidas en el sitio empiezan con «/», el resto son objetos del bucket público «site-media». */
export function mediaUrl(path: string): string {
  if (path.startsWith("/")) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/site-media/${path}`;
}

export function getHeroMedia(id: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!id || !base) return null;
  const path = base + "/storage/v1/object/public/" + HERO_MEDIA_BUCKET + "/";
  const media = heroMediaPaths(id);
  return { video: path + media.video, poster: path + media.poster };
}

export const whatsappLink = (s: Pick<SiteSettings, "whatsappNumber" | "whatsappMessage">) => `https://wa.me/${s.whatsappNumber}?text=${encodeURIComponent(s.whatsappMessage)}`;
export const whatsappDisplay = (n: string) => (n.startsWith("549") && n.length === 13 ? `+54 9 ${n.slice(3, 7)} ${n.slice(7, 9)}-${n.slice(9)}` : `+${n}`);
