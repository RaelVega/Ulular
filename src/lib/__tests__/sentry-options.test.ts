import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { scrubEvent, scrubText } from "../sentry-options";

describe("limpieza de datos antes de enviar errores", () => {
  it("borra teléfonos y correos de los textos", () => {
    expect(scrubText("Falló para 442 406 7325 y ana@gmail.com")).toBe(
      "Falló para [teléfono] y [correo]",
    );
  });

  it("quita cuerpo, cookies, consulta, usuario y cabeceras salvo el navegador", () => {
    const event = {
      type: undefined,
      message: "Error con +52 1 442 000 9999",
      exception: { values: [{ value: "WhatsApp 4420009999 inválido" }] },
      request: {
        url: "https://ulular.vercel.app/reserva/UL-ABC123?tel=4420009999",
        data: { phone: "4420009999" },
        cookies: { sb: "x" },
        query_string: "tel=4420009999",
        headers: { "user-agent": "Safari", cookie: "x", referer: "y" },
      },
      user: { ip_address: "1.2.3.4" },
      breadcrumbs: [{ message: "POST ana@gmail.com", data: { url: "/api/bookings?x=1", body: "{}" } }],
    } as unknown as ErrorEvent;
    const out = scrubEvent(event)!;
    expect(out.message).not.toMatch(/\d{7}/);
    expect(out.exception?.values?.[0]?.value).toBe("WhatsApp [teléfono] inválido");
    expect(out.request?.data).toBeUndefined();
    expect(out.request?.cookies).toBeUndefined();
    expect(out.request?.url).toBe("https://ulular.vercel.app/reserva/UL-ABC123");
    expect(out.request?.headers).toEqual({ "user-agent": "Safari" });
    expect(out.user).toBeUndefined();
    expect(out.breadcrumbs?.[0]?.message).toBe("POST [correo]");
    expect(out.breadcrumbs?.[0]?.data?.body).toBeUndefined();
  });

  it("no confunde códigos de reserva ni horas con teléfonos", () => {
    expect(scrubText("UL-AZB8N7 a las 17:00 · $300")).toBe("UL-AZB8N7 a las 17:00 · $300");
  });
});
