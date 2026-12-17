import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { mailAdapter } = await import("@/lib/mail");

const mail = { to: "persona@example.test", subject: "Asunto", text: "Hola", html: "<p>Hola</p>", idempotencyKey: "outbox/1" };
const useResend = () => {
  vi.stubEnv("MAIL_ADAPTER", "resend");
  vi.stubEnv("RESEND_API_KEY", "clave-de-prueba");
  vi.stubEnv("MAIL_FROM", "no-reply@cachorrosproducciones.com");
};
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("adaptador de Resend", () => {
  it("envía con remitente, clave e idempotencia", async () => {
    useResend();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "x" })));
    vi.stubGlobal("fetch", fetchMock);
    await mailAdapter().send(mail);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ Authorization: "Bearer clave-de-prueba", "Idempotency-Key": "outbox/1" });
    expect(JSON.parse(init.body)).toEqual({ from: "Cachorros Producciones <no-reply@cachorrosproducciones.com>", to: [mail.to], subject: "Asunto", text: "Hola", html: "<p>Hola</p>" });
  });
  it("informa el error sin copiar el mensaje del proveedor", async () => {
    useResend();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: "daily_quota_exceeded", message: "persona@example.test" }), { status: 429 })));
    await expect(mailAdapter().send(mail)).rejects.toThrow(/^Resend respondió 429 \(daily_quota_exceeded\)$/);
  });
  it("sin clave o remitente no llama a la red", async () => {
    vi.stubEnv("MAIL_ADAPTER", "resend");
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(mailAdapter().send(mail)).rejects.toThrow("Falta RESEND_API_KEY o MAIL_FROM");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
