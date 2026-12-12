import { describe, expect, it } from "vitest";
import { eventDateShort, eventDay, eventLabel, eventLong, eventMonthShort, eventTime, eventWeekdayShort, formatArs, formatCountdown, ticketVisibilityCutoff } from "@/lib/format";

describe("formatArs", () => {
  it("formatea centavos enteros en ARS", () => {
    expect(formatArs(1_200_000)).toBe("$ 12.000");
    expect(formatArs(2_400_000)).toBe("$ 24.000");
    expect(formatArs(123_456)).toBe("$ 1.234,56");
    expect(formatArs(0)).toBe("$ 0");
  });
  it("rechaza importes que no son enteros", () => {
    expect(() => formatArs(10.5)).toThrow(RangeError);
  });
});

describe("fechas en hora de Córdoba", () => {
  const iso = "2026-12-13T01:00:00Z"; // UTC-3 → sábado 12 de diciembre, 22:00
  it("muestra día, mes y hora locales, no los de UTC", () => {
    expect(eventDay(iso)).toBe("12");
    expect(eventMonthShort(iso)).toBe("dic");
    expect(eventWeekdayShort(iso)).toBe("Sáb");
    expect(eventTime(iso)).toBe("22:00 h");
    expect(eventLong(iso)).toBe("Sábado 12 de diciembre de 2026, 22:00 h");
  });
});

describe("formatCountdown", () => {
  it("formatea mm:ss y no baja de cero", () => {
    expect(formatCountdown(30 * 60)).toBe("30:00");
    expect(formatCountdown(61)).toBe("01:01");
    expect(formatCountdown(-5)).toBe("00:00");
  });
});

import { cordobaLocalToIso, parseArsToCents } from "@/lib/format";

describe("parseArsToCents", () => {
  it("interpreta importes argentinos sin ambigüedad", () => {
    expect(parseArsToCents("24000")).toBe(2_400_000);
    expect(parseArsToCents("24.000")).toBe(2_400_000);
    expect(parseArsToCents("$ 24.000,50")).toBe(2_400_050);
    expect(parseArsToCents("1.234.567")).toBe(123_456_700);
    expect(parseArsToCents("12,5")).toBe(1_250);
  });
  it("rechaza entradas ambiguas o inválidas", () => {
    for (const bad of ["", "abc", "24,000.50", "1.23", "0", "-5", "24.00", "1,234,567"]) expect(parseArsToCents(bad), bad).toBeNull();
  });
});

describe("cordobaLocalToIso", () => {
  it("convierte hora de Córdoba (UTC-3) a ISO absoluto", () => {
    expect(cordobaLocalToIso("2026-12-12T21:10")).toBe("2026-12-13T00:10:00.000Z");
  });
  it("rechaza formatos inválidos", () => {
    expect(cordobaLocalToIso("12/12/2026 21:10")).toBeNull();
    expect(cordobaLocalToIso("2026-13-40T99:99")).toBeNull();
  });
});

import { isoToCordobaLocal } from "@/lib/format";

describe("isoToCordobaLocal", () => {
  it("ida y vuelta con cordobaLocalToIso", () => {
    const iso = "2026-12-13T01:00:00.000Z";
    expect(isoToCordobaLocal(iso)).toBe("2026-12-12T22:00");
    expect(cordobaLocalToIso(isoToCordobaLocal(iso))).toBe(iso);
  });
});

describe("eventLabel", () => {
  it("nombre + día del evento en hora de Córdoba, sin hora", () => {
    expect(eventDateShort("2026-10-22T23:00:00Z")).toBe("22-10-2026");
    // 02:00 UTC del 23 = 23:00 del 22 en Córdoba
    expect(eventLabel("Noche de Salsa y Bachata", "2026-10-23T02:00:00Z")).toBe("Noche de Salsa y Bachata 22-10-2026");
  });
});

describe("ticketVisibilityCutoff", () => {
  it("conserva toda la fecha del evento hasta el final del segundo día posterior en Córdoba", () => {
    expect(ticketVisibilityCutoff(new Date("2026-12-13T02:59:59.999Z"))).toBe("2026-12-10T03:00:00.000Z");
    expect(ticketVisibilityCutoff(new Date("2026-12-13T03:00:00.000Z"))).toBe("2026-12-11T03:00:00.000Z");
  });
  it("cruza correctamente el cambio de año", () => {
    expect(ticketVisibilityCutoff(new Date("2027-01-01T03:00:00Z"))).toBe("2026-12-30T03:00:00.000Z");
  });
});
