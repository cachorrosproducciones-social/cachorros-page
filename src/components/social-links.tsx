import type { SiteSettings } from "@/lib/site-settings";
import { ExternalLink } from "./external-link";

export type SocialNet = "instagram" | "facebook" | "tiktok" | "youtube";
type Net = SocialNet;
const NETS: { key: Net; field: keyof SiteSettings; label: string }[] = [
  { key: "instagram", field: "instagramUrl", label: "Instagram" },
  { key: "facebook", field: "facebookUrl", label: "Facebook" },
  { key: "tiktok", field: "tiktokUrl", label: "TikTok" },
  { key: "youtube", field: "youtubeUrl", label: "YouTube" },
];

/** Íconos de trazo (mismo grosor y esquinas que el resto del sistema). */
const ICON: Record<Net, React.ReactNode> = {
  instagram: <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.2 6.8v.1" /></>,
  facebook: <path d="M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V21H14v-6.5h2.4l.6-3.5H14V8.9c0-.2.1-.4.4-.4Z" />,
  tiktok: <path d="M14.5 3v11.2a3.2 3.2 0 1 1-3.2-3.2M14.5 3c.3 2.4 1.9 4 4.5 4.2" />,
  youtube: <><rect x="3" y="5.5" width="18" height="13" rx="4" /><path d="m10.5 9.5 4 2.5-4 2.5z" /></>,
};

export function SocialIcon({ net }: { net: SocialNet }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[net]}</svg>;
}

/** Redes que el administrador cargó en el panel; las que están vacías no se muestran. Todas abren en pestaña nueva. */
export function SocialLinks({ settings }: { settings: SiteSettings }) {
  const links = NETS.filter((n) => settings[n.field]);
  if (links.length === 0) return null;
  return (
    <div className="social">
      {links.map((n) => (
        <ExternalLink key={n.key} href={settings[n.field] as string} hint={false}
          className={n.key === "instagram" ? "social__follow" : undefined}
          aria-label={n.key === "instagram" ? "Seguinos en Instagram (se abre en una pestaña nueva)" : n.label + " de Cachorros Producciones (se abre en una pestaña nueva)"}>
          <SocialIcon net={n.key} />
          {n.key === "instagram" ? <span>Seguinos</span> : null}
        </ExternalLink>
      ))}
    </div>
  );
}
