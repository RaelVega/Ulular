import { describe, expect, it } from "vitest";
import {
  buildBandToStudioBookingUrl,
  buildSpecialScheduleWhatsAppUrl,
  buildStudioConfirmToBandUrl,
  buildTransportQuoteWhatsAppUrl,
  normalizePhoneForWhatsApp,
} from "../whatsapp";

describe("whatsapp helpers", () => {
  it("normalizes 10-digit Mexican numbers with prefix 52", () => {
    expect(normalizePhoneForWhatsApp("442 562 8121")).toBe("524425628121");
    expect(normalizePhoneForWhatsApp("+52 442 562 8121")).toBe("524425628121");
  });

  it("builds special schedule URL pointing to studio WhatsApp", () => {
    const url = buildSpecialScheduleWhatsAppUrl("Lunes 19:00");
    expect(url).toContain("https://wa.me/524424067325?text=");
    expect(decodeURIComponent(url)).toContain("Lunes 19:00");
  });

  it("builds band-to-studio booking request URL with code and total", () => {
    const url = buildBandToStudioBookingUrl({
      bandName: "Los Ruidos",
      dateLabel: "Sáb 24 oct",
      startTime: "18:00",
      endTime: "20:00",
      hours: 2,
      total: 300,
      code: "UL-7K2Q",
    });
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain("Los Ruidos");
    expect(decoded).toContain("$300 MXN");
    expect(decoded).toContain("UL-7K2Q");
  });

  it("builds studio confirmation URL to band phone", () => {
    const url = buildStudioConfirmToBandUrl("4421234567", {
      bandName: "Los Ruidos",
      dateLabel: "Sáb 24 oct",
      startTime: "18:00",
      endTime: "20:00",
      hours: 2,
      total: 300,
      code: "UL-7K2Q",
      statusUrl: "https://ulular.mx/reserva/UL-7K2Q",
    });
    expect(url).toContain("https://wa.me/524421234567?text=");
    expect(decodeURIComponent(url)).toContain("Confirmado");
  });

  it("builds transport quote URL to the transport WhatsApp with blank fields", () => {
    const url = buildTransportQuoteWhatsAppUrl();
    expect(url).toContain("https://wa.me/524424067325?text=");
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain("cotizar el transporte");
    expect(decoded).toContain("Origen:");
    expect(decoded).toContain("Destino:");
    expect(decoded).toContain("Fecha:");
    expect(decoded).toContain("Equipo:");
  });

  it("prefills transport quote details when provided", () => {
    const decoded = decodeURIComponent(
      buildTransportQuoteWhatsAppUrl({
        origin: "Centro, Querétaro",
        destination: "San Juan del Río",
        date: "Sáb 12 dic",
        equipment: "2 bocinas y una consola",
      }),
    );
    expect(decoded).toContain("Origen: Centro, Querétaro");
    expect(decoded).toContain("Destino: San Juan del Río");
    expect(decoded).toContain("Fecha: Sáb 12 dic");
    expect(decoded).toContain("Equipo: 2 bocinas y una consola");
  });
});

describe("formatMxPhone", () => {
  it("muestra los 10 dígitos agrupados como se marcan en México", async () => {
    const { formatMxPhone, WHATSAPP_DISPLAY, WHATSAPP_NUMBER } = await import("../constants");
    expect(formatMxPhone("524424067325")).toBe("442 406 7325");
    expect(formatMxPhone("4424067325")).toBe("442 406 7325");
    expect(formatMxPhone("+52 1 442 406 7325")).toBe("442 406 7325");
    expect(formatMxPhone("123")).toBe("123");
    expect(WHATSAPP_DISPLAY).toBe(formatMxPhone(WHATSAPP_NUMBER));
  });
});
