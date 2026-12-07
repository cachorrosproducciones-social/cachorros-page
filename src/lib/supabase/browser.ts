import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { cookieNameFor, type SessionScope } from "./config";

/** Una instancia por sesión: la del sitio (compradores) y la del panel (personal) conviven en la misma pestaña sin pisarse. */
const clients: Partial<Record<SessionScope, SupabaseClient<Database>>> = {};

/** Cliente del navegador. Las NEXT_PUBLIC_* se incorporan al bundle en el build. `scope` elige la sesión (sitio o panel). */
export function createClient(scope: SessionScope = "site") {
  return (clients[scope] ??= createBrowserClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { name: cookieNameFor(scope) },
    isSingleton: false, // la librería guarda una sola instancia global; acá se guarda una por cookie
  }));
}
