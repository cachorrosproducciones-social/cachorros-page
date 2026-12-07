import "server-only";
import { createPublicClient } from "./supabase/server";

export interface LegalVersions {
  privacy: string;
  terms: string;
}

/** Versiones vigentes de la política y las condiciones. El alta las valida del lado servidor (disparador). */
export async function currentLegalVersions(): Promise<LegalVersions> {
  const db = createPublicClient();
  const [privacy, terms] = await Promise.all([db.rpc("current_legal_version", { p_kind: "privacy" }), db.rpc("current_legal_version", { p_kind: "terms" })]);
  if (privacy.error || terms.error || !privacy.data || !terms.data) throw new Error("No hay versiones legales vigentes publicadas");
  return { privacy: privacy.data, terms: terms.data };
}
