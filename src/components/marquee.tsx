import { ScrollX } from "./scroll-motion";

/** El conteo del baile: salsa marca 1 2 3 · 5 6 7; bachata, 1 2 3 y el «tap». */
const BEATS: { w: string; count?: boolean }[] = [
  { w: "Salsa" }, { w: "1 2 3 · 5 6 7", count: true },
  { w: "Bachata" }, { w: "1 2 3 tap", count: true },
  { w: "Dance Social Friendly" }, { w: "Córdoba" },
];

/** Cinta decorativa (aria-hidden), derecha como el filete impreso de una funda: marcha sola y además se corre de costado con el scroll.
 * La marcha se detiene con prefers-reduced-motion (ver globals.css). */
export function Marquee() {
  const row = [...BEATS, ...BEATS, ...BEATS];
  return (
    <div className="lp-band" aria-hidden="true">
      <ScrollX rotate={0} className="marquee lp-marquee">
        <div className="marquee__track">
          {[...row, ...row].map((b, i) => <span key={i} className={b.count ? "lp-marquee__count" : undefined}>{b.w}</span>)}
        </div>
      </ScrollX>
    </div>
  );
}
