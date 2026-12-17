"use client";

import { useRef, useState } from "react";
import type { ReceiptData } from "@/lib/receipt/parse";

const MAX_BYTES = 10 * 1024 * 1024;

/** Lee un comprobante en el navegador y lleva el progreso. Si la lectura falla, quien la usa sigue sin ella. */
export function useReceiptReader() {
  const [data, setData] = useState<ReceiptData | null>(null);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  async function read(file: File): Promise<ReceiptData | null> {
    const turn = ++latest.current;
    setData(null);
    setFailed(false);
    setProgress(0);
    if (file.size > MAX_BYTES) { setFailed(true); return null; }
    setReading(true);
    try {
      const { readReceipt } = await import("@/lib/receipt/read");
      const result = await readReceipt(file, (p) => { if (turn === latest.current) setProgress(p); });
      if (turn !== latest.current) return null;
      setData(result);
      return result;
    } catch {
      if (turn === latest.current) setFailed(true);
      return null;
    } finally {
      if (turn === latest.current) setReading(false);
    }
  }

  return { data, reading, progress, failed, read };
}
