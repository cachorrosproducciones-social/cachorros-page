import { ExternalLink } from "./external-link";
import { Icon } from "./icons";

/** Indicaciones en Google Maps: la dirección cargada o, si no hay, el nombre del salón. Siempre con localidad y país. */
function directionsUrl(label: string, city: string, address: string | null) {
  const destination = (address ?? label).split(",").map((part) => part.trim()).filter(Boolean);
  for (const part of [city, "Argentina"]) {
    if (!destination.some((value) => value.localeCompare(part, "es", { sensitivity: "base" }) === 0)) destination.push(part);
  }
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", destination.join(", "));
  return url.href;
}

/** El lugar de una fecha: todo el bloque (salón, dirección y «Cómo llegar») abre el mapa. */
export function VenueLink({ venue, city, address }: { venue: string; city: string; address: string | null }) {
  const label = [venue, city].join(", ");
  return (
    <ExternalLink className="venue-link" href={directionsUrl(label, city, address)}>
      <span className="venue-link__place">{label}</span>
      {address && address !== label ? <span className="venue-link__address">{address}</span> : null}
      <span className="venue-link__go"><Icon name="pin" width={18} height={18} />Cómo llegar</span>
    </ExternalLink>
  );
}
