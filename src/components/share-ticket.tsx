"use client";

import { useState } from "react";
import { Icon } from "./icons";

const W = 720, H = 980;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out.slice(0, 3);
}

/** Imagen lista para mandar: el QR de ESTA entrada con el evento y la fecha, para que quien la recibe sepa qué es. */
async function ticketImage(qrSrc: string, title: string, when: string, index: number, total: number): Promise<Blob> {
  const qr = new Image();
  qr.src = qrSrc;
  await qr.decode();
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#0a0a0a"; ctx.fillRect(0, 0, W, 18);
  ctx.textAlign = "center"; ctx.fillStyle = "#0a0a0a";
  ctx.font = "900 46px Arial, Helvetica, sans-serif";
  let y = 100;
  for (const l of wrap(ctx, title.toUpperCase(), W - 100)) { ctx.fillText(l, W / 2, y); y += 54; }
  ctx.font = "700 28px Arial, Helvetica, sans-serif"; ctx.fillStyle = "#3d3d3d";
  for (const l of wrap(ctx, when, W - 100)) { ctx.fillText(l, W / 2, y + 10); y += 36; }
  const size = 520, top = Math.max(y + 40, 270);
  ctx.imageSmoothingEnabled = false; // el QR queda nítido
  ctx.drawImage(qr, (W - size) / 2, top, size, size);
  ctx.fillStyle = "#0a0a0a"; ctx.font = "800 34px Arial, Helvetica, sans-serif";
  ctx.fillText(`Entrada ${index} de ${total}`, W / 2, top + size + 62);
  ctx.fillStyle = "#3d3d3d"; ctx.font = "600 24px Arial, Helvetica, sans-serif";
  ctx.fillText("Sirve para un solo ingreso", W / 2, top + size + 104);
  ctx.fillText("Cachorros Producciones", W / 2, H - 40);
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("sin imagen"))), "image/png"));
}

/**
 * Compartir UNA entrada: abre el menú del teléfono (WhatsApp, Instagram, Mensajes…) con la imagen de su QR. Donde el navegador
 * no puede compartir archivos (computadora), guarda la imagen para mandarla a mano. Cada QR sigue valiendo un solo ingreso.
 */
export function ShareTicket({ qrSrc, title, when, index, total }: { qrSrc: string; title: string; when: string; index: number; total: number }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function share() {
    setBusy(true); setNote("");
    try {
      const blob = await ticketImage(qrSrc, title, when, index, total);
      const name = `entrada-${index}-de-${total}.png`;
      const file = new File([blob], name, { type: "image/png" });
      const text = `Entrada ${index} de ${total} · ${title} · ${when}. Mostrá este QR en la puerta: sirve para un solo ingreso.`;
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Entrada · ${title}`, text });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setNote("Guardamos la imagen de esta entrada. Mandala por WhatsApp, Instagram o donde quieras.");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote("No pudimos preparar la imagen. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ticket__share">
      <button type="button" className="btn btn--ghost btn--sm" onClick={share} disabled={busy} aria-label={`Compartir la entrada ${index} de ${total}`}>
        <Icon name="share" width={18} height={18} />{busy ? "Preparando…" : "Compartir esta entrada"}
      </button>
      <p role="status" className="small mute">{note}</p>
    </div>
  );
}
