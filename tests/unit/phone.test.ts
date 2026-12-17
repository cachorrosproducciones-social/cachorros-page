import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone, whatsappChat } from "../../src/lib/phone";

describe("celular del comprador", () => {
  it.each([
    ["351 123 4567", "5493511234567"],
    ["0351 15 123-4567", "5493511234567"],
    ["3547 56-4055", "5493547564055"],
    ["03547 15 564055", "5493547564055"],
    ["11 15 2345 6789", "5491123456789"],
    ["+54 9 351 123 4567", "5493511234567"],
    ["54 351 1234567", "5493511234567"],
    ["0054 9 3547 564055", "5493547564055"],
    ["+598 99 123 456", "59899123456"],
  ])("«%s» → %s", (typed, expected) => expect(normalizePhone(typed)).toBe(expected));

  it.each(["", "123", "15 123 4567", "1561234567", "564055", "abc", "+54 9 123"])("«%s» no alcanza", (typed) => expect(normalizePhone(typed)).toBeNull());

  it("lo que se muestra se puede volver a guardar sin cambiar", () => expect(normalizePhone(formatPhone("5493547564055"))).toBe("5493547564055"));

  it("arma el enlace de chat con el mensaje", () => expect(whatsappChat("5493511234567", "Hola, pedido #A1")).toBe("https://wa.me/5493511234567?text=Hola%2C%20pedido%20%23A1"));
});
