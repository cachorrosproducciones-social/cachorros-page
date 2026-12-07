import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "../database.types";
import { cookieNameFor, publishableKey, serverUrl, type SessionScope } from "./config";

/**
 * Cliente con la sesión de quien hace el pedido (cookies). Para lecturas privadas y mutaciones.
 * `scope`: "site" (compradores, por defecto) o "staff" (panel y puerta). Cada una vive en su propia cookie.
 */
export async function createClient(scope: SessionScope = "site") {
  const store = await cookies();
  return createServerClient<Database>(serverUrl(), publishableKey(), {
    cookieOptions: { name: cookieNameFor(scope) },
    cookies: {
      getAll: () => store.getAll(),
      setAll(toSet) {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: el proxy ya refresca la sesión, se ignora.
        }
      },
    },
  });
}

/** Cliente anónimo y sin cookies: para contenido público (agenda, fichas, galería). Aplica RLS como `anon`. */
export function createPublicClient() {
  return createJsClient<Database>(serverUrl(), publishableKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Usuario VALIDADO contra el servidor de Auth (no solo decodificado de la cookie).
 * Usar siempre esto, y no getSession(), para decidir acceso.
 */
export async function getUser(scope: SessionScope = "site") {
  const supabase = await createClient(scope);
  const { data, error } = await supabase.auth.getUser();
  return { supabase, user: error ? null : data.user };
}

/** Usuario validado de la sesión del PERSONAL (cookie del panel). Para todo /admin, /puerta y /api/admin. */
export const getStaffUser = () => getUser("staff");
