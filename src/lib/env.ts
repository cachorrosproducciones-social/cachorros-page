import { z } from "zod";

/**
 * Variables públicas (llegan al navegador) y de servidor, validadas en el borde.
 * - NEXT_PUBLIC_SUPABASE_URL: URL que alcanza el NAVEGADOR (host).
 * - SUPABASE_URL_INTERNAL: URL que alcanza el CONTENEDOR de Next (puerta de enlace al host).
 */
const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const serverSchema = z.object({
  SUPABASE_URL_INTERNAL: z.url(),
});

export function parsePublicEnv(source: Record<string, string | undefined>) {
  return publicSchema.parse(source);
}

export function parseServerEnv(source: Record<string, string | undefined>) {
  return serverSchema.parse(source);
}
