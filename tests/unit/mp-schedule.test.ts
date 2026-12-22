import { describe, expect, it } from "vitest";
import { intervalFor, isDue } from "@/lib/mercadopago/schedule";

const MIN = 60_000;
const T0 = Date.parse("2026-12-18T19:49:00Z");
const at = (min: number) => T0 + min * MIN;
const check = (lastMin: number | null) => ({ createdAt: new Date(T0), lastCheckedAt: lastMin === null ? null : new Date(at(lastMin)) });

describe("cuándo se vuelve a buscar un pago", () => {
  it("no busca antes de los 3 minutos: la pantalla ya hizo el primer intento", () => {
    expect(isDue(check(null), at(2))).toBe(false);
    expect(isDue(check(null), at(3))).toBe(true);
  });

  it("los primeros 15 minutos busca cada vuelta del programador (~5 min)", () => {
    expect(isDue(check(3), at(6))).toBe(false); // recién buscó
    expect(isDue(check(3), at(7))).toBe(true); // pasaron 4 min
    expect(isDue(check(10), at(14))).toBe(true);
  });

  it("de 15 minutos a 2 horas, cada ~10 minutos", () => {
    expect(isDue(check(20), at(25))).toBe(false);
    expect(isDue(check(20), at(30))).toBe(true);
  });

  it("pasadas las 2 horas, cada ~30 minutos", () => {
    expect(isDue(check(200), at(220))).toBe(false);
    expect(isDue(check(200), at(229))).toBe(true);
  });

  it("si nunca se buscó, toca apenas pasa la espera mínima", () => {
    expect(isDue(check(null), at(10))).toBe(true);
  });

  it("los intervalos crecen con la edad", () => {
    expect(intervalFor(5 * MIN)).toBeLessThan(intervalFor(30 * MIN));
    expect(intervalFor(30 * MIN)).toBeLessThan(intervalFor(5 * 60 * MIN));
  });
});
