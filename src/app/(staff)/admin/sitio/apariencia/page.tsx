import { redirect } from "next/navigation";

/** Apariencia se fusionó con Portada: se conserva la dirección vieja para los marcadores. */
export default function AppearanceRedirect(): never {
  redirect("/admin/sitio/portada#apariencia");
}
