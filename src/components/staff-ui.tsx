/** Piezas chicas del panel, sin dependencias: se pueden usar tanto en el servidor como en componentes de cliente. */

/** Barra de cupo: cuántas entradas están tomadas sobre el total. Con texto siempre visible (no depende del color). */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="meter">
      <div className="meter__text"><span>{label}</span><b className="num">{value} <span className="mute">de {max}</span></b></div>
      <div className="meter__track" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={`${label}: ${value} de ${max}`}>
        <span className="meter__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Bloque de fecha (día grande + mes), la misma lengua que la agenda pública. */
export function DateTile({ day, month, muted }: { day: string; month: string; muted?: boolean }) {
  return <span className={`dtile${muted ? " dtile--muted" : ""}`} aria-hidden="true"><b>{day}</b><span>{month}</span></span>;
}
