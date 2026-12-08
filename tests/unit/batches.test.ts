import { describe, expect, it } from "vitest";
import { dayFromSaleEnd, isUnlimited, saleEndFromDay, UNLIMITED_QUOTA } from "@/lib/batches";

describe("tandas: cierre por día", () => {
  it("«Vende hasta» vale todo ese día en Córdoba: el corte es la medianoche siguiente (03:00 UTC)", () => {
    expect(saleEndFromDay("2027-08-07")).toBe("2027-08-08T03:00:00.000Z");
    expect(saleEndFromDay("2027-12-31")).toBe("2028-01-01T03:00:00.000Z");
    expect(saleEndFromDay("2028-02-29")).toBe("2028-03-01T03:00:00.000Z");
  });
  it("rechaza días inválidos o con hora", () => {
    expect(saleEndFromDay("2027-02-30")).toBeNull();
    expect(saleEndFromDay("2027-08-07T10:00")).toBeNull();
    expect(saleEndFromDay("")).toBeNull();
  });
  it("ida y vuelta: el campo vuelve a mostrar el mismo día", () => {
    for (const d of ["2027-08-07", "2027-12-31", "2028-02-29"]) expect(dayFromSaleEnd(saleEndFromDay(d)!)).toBe(d);
  });
  it("sin límite de cupo", () => {
    expect(isUnlimited(UNLIMITED_QUOTA)).toBe(true);
    expect(isUnlimited(120)).toBe(false);
  });
});
