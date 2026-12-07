import { expect, test } from "@playwright/test";
import { randomInt } from "node:crypto";
import { adminClient, createUser, deleteUser, waitForMailBySubject, type TestUser } from "../helpers/local";
import { loginUI, loginStaffUI } from "./helpers";

// REQ-10 (evaluación tardía, T08 a nivel interfaz): conciliación ASISTIDA con un reporte SINTÉTICO. La automatización está desactivada.

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const HEAD = "TRANSACTION_DATE,SOURCE_ID,EXTERNAL_REFERENCE,TRANSACTION_TYPE,TRANSACTION_AMOUNT,TRANSACTION_CURRENCY";

test.describe("conciliación asistida con reporte de Mercado Pago", () => {
  let buyerA: TestUser, buyerB: TestUser, pay: TestUser;
  test.beforeEach(async () => { [buyerA, buyerB, pay] = await Promise.all([createUser(), createUser(), createUser({ role: "payments" })]); });
  test.afterEach(async () => { await Promise.all([deleteUser(buyerA.id), deleteUser(buyerB.id), deleteUser(pay.id)]); });

  async function buy(page: import("@playwright/test").Page, who: TestUser, operation: string | null) {
    await loginUI(page, who, "/comprar/noche-de-salsa-y-bachata");
    await page.getByRole("button", { name: /Reservar y pagar/ }).click();
    await page.waitForURL(/\/cuenta\/pedidos\/[A-Z0-9]{8}$/, { timeout: 20000 });
    const code = page.url().split("/").pop()!;
    if (operation) await page.getByLabel(/Número de operación/).fill(operation);
    await page.locator("#comprobante").setInputFiles({ name: "ok.png", mimeType: "image/png", buffer: PNG });
    await page.getByRole("button", { name: /Enviar comprobante/ }).click();
    await expect(page.getByText("Comprobante recibido.").first()).toBeVisible({ timeout: 20000 });
    await page.context().clearCookies();
    return code;
  }

  test("el número de operación declarado llega a producción y solo lo inequívoco se confirma", async ({ page }) => {
    const opA = `${randomInt(1e9, 9e9)}`, opB = `${randomInt(1e9, 9e9)}`;
    const codeA = await buy(page, buyerA, opA);
    const codeB = await buy(page, buyerB, opB); // B declara su operación pero el reporte trae un importe distinto

    await loginStaffUI(page, pay, "/admin");
    await page.getByRole("button", { name: new RegExp(`#${codeA}`) }).click();
    await expect(page.getByText(opA)).toBeVisible(); // «N.º de operación declarado»

    const when = new Date(Date.now() + 60_000).toISOString();
    const csv = [HEAD, `${when},${opA},,SETTLEMENT,24000.00,ARS`, `${when},${opB},,SETTLEMENT,23999.00,ARS`, `${when},${randomInt(1e9, 9e9)},,SETTLEMENT,24000.00,ARS`].join("\n");

    await page.goto("/admin/mercadopago");
    await expect(page.getByText("Automatización desactivada.")).toBeVisible();
    await page.locator("#reporte").setInputFiles({ name: "reporte.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    const fila = (code: string) => page.getByRole("listitem").filter({ hasText: `#${code}` });
    await expect(fila(codeA)).toContainText("Coincide", { timeout: 15000 });
    await expect(fila(codeB)).toContainText("Importe distinto");
    await expect(fila(codeB)).toContainText("revisión manual");

    // La vista previa no cambió nada todavía.
    const { data: before } = await adminClient().from("orders").select("status").eq("code", codeA).single();
    expect(before!.status).toBe("en_revision");

    await page.getByRole("button", { name: /Confirmar 1 coincidencia/ }).click();
    await expect(page.getByText(/1 pedido\(s\) confirmado\(s\)/)).toBeVisible({ timeout: 20000 });

    const { data: a } = await adminClient().from("orders").select("status").eq("code", codeA).single();
    const { data: b } = await adminClient().from("orders").select("status").eq("code", codeB).single();
    expect(a!.status).toBe("confirmado");
    expect(b!.status).toBe("en_revision"); // sigue para revisión manual
    const { data: tickets } = await adminClient().from("tickets").select("id").eq("holder_id", buyerA.id);
    expect(tickets).toHaveLength(2); // misma transacción: confirmación + emisión
    const { data: audit } = await adminClient().from("audit_log").select("actor").eq("action", "pedido_confirmar").order("id", { ascending: false }).limit(1);
    expect(audit![0]!.actor).toBe(pay.id); // auditado con quien confirmó
    await waitForMailBySubject(buyerA.email, `Pago confirmado · #${codeA}`);
  });

  test("solo monto o fecha nunca alcanzan: sin número de operación declarado queda manual", async ({ page }) => {
    const code = await buy(page, buyerA, null);
    await loginStaffUI(page, pay, "/admin/mercadopago");
    const csv = [HEAD, `${new Date(Date.now() + 60_000).toISOString()},${randomInt(1e9, 9e9)},,SETTLEMENT,24000.00,ARS`].join("\n");
    await page.locator("#reporte").setInputFiles({ name: "reporte.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(page.getByRole("listitem").filter({ hasText: `#${code}` })).toContainText("Sin n.º de operación", { timeout: 15000 });
    await expect(page.getByRole("button", { name: "No hay coincidencias inequívocas" })).toBeDisabled();
  });

  test("un archivo inválido se rechaza con un mensaje claro y un comprador no entra", async ({ page }) => {
    await loginStaffUI(page, pay, "/admin/mercadopago");
    await page.locator("#reporte").setInputFiles({ name: "malo.csv", mimeType: "text/csv", buffer: Buffer.from("A,B\n1,2\n3,4 relleno para pasar el mínimo") });
    await expect(page.getByRole("alert").filter({ hasText: "Faltan columnas" })).toBeVisible({ timeout: 15000 });
    await page.context().clearCookies();
    await loginUI(page, buyerA);
    await page.goto("/admin/mercadopago"); // la sesión del sitio no vale en el panel: pide el ingreso del personal
    await expect(page).toHaveURL(/\/admin\/ingresar/);
    await expect(page.locator("#reporte")).toHaveCount(0);
  });
});
