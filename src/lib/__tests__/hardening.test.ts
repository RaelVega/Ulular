import { beforeEach, describe, expect, it } from "vitest";
import { bookingFormSchema, BAND_NAME_MAX } from "../bookings-engine";
import { hitMemoryLimit, resetMemoryLimits } from "../server/rate-limit";

const valid = {
  bandName: "Los Ensayos",
  phone: "4421234567",
  dateStr: "2026-12-20",
  startHour: 18,
  hours: 2,
  acceptRules: true as const,
};

describe("límite de peticiones en memoria", () => {
  beforeEach(() => resetMemoryLimits());

  it("deja pasar hasta el límite y bloquea el siguiente", () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) expect(hitMemoryLimit("k", 5, 60, now).ok).toBe(true);
    const blocked = hitMemoryLimit("k", 5, 60, now + 1000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(59);
  });

  it("reinicia la ventana al vencer", () => {
    const now = 1_000_000;
    for (let i = 0; i < 6; i++) hitMemoryLimit("k", 5, 60, now);
    expect(hitMemoryLimit("k", 5, 60, now + 60_000).ok).toBe(true);
  });

  it("cuenta cada llave por separado", () => {
    for (let i = 0; i < 6; i++) hitMemoryLimit("a", 5, 60, 0);
    expect(hitMemoryLimit("b", 5, 60, 0).ok).toBe(true);
  });
});

describe("validación del formulario de reserva", () => {
  it("acepta una reserva válida", () => {
    expect(bookingFormSchema.safeParse(valid).success).toBe(true);
  });

  it("rechaza nombres de banda demasiado largos", () => {
    const r = bookingFormSchema.safeParse({ ...valid, bandName: "A".repeat(BAND_NAME_MAX + 1) });
    expect(r.success).toBe(false);
  });

  it("explica en español qué campo falta", () => {
    const r = bookingFormSchema.safeParse({ ...valid, bandName: undefined });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Escribe el nombre de tu banda o proyecto.");
  });

  it("acepta emojis y acentos en el nombre", () => {
    expect(bookingFormSchema.safeParse({ ...valid, bandName: "Los Pájaros 🎸" }).success).toBe(true);
  });
});
