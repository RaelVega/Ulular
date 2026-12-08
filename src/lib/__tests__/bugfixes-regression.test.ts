import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bookingRowSchema,
  buildQueretaroIso,
  extractDateAndHoursFromBooking,
  formatHourLabel,
  getDaySlotsAvailability,
} from "../bookings-engine";
import { createNewBooking } from "../bookings-store";
import { syncBookingToGoogleCalendar } from "../google-calendar";
import type { BookingRow } from "../supabase/types";

const baseBooking: BookingRow = {
  id: "bk-reg-1",
  code: "UL-R3GX",
  band_name: "Banda Regresión",
  contact_name: null,
  phone: "4421234567",
  starts_at: buildQueretaroIso("2026-12-08", 18),
  ends_at: buildQueretaroIso("2026-12-08", 20),
  hours: 2,
  total: 300,
  paid: false,
  status: "pending",
  notes: null,
  admin_notes: null,
  google_event_id: null,
  source: "web",
  created_at: "2026-12-05T12:00:00-06:00",
};

describe("horas que cruzan medianoche", () => {
  it("buildQueretaroIso pasa horas >= 24 al día siguiente (antes generaba T26:00 → NaN)", () => {
    expect(buildQueretaroIso("2026-12-08", 24)).toBe("2026-12-09T00:00:00-06:00");
    expect(buildQueretaroIso("2026-12-08", 26)).toBe("2026-12-09T02:00:00-06:00");
    expect(buildQueretaroIso("2026-12-31", 28)).toBe("2027-01-01T04:00:00-06:00");
    expect(Number.isFinite(Date.parse(buildQueretaroIso("2026-12-08", 28)))).toBe(true);
    // Formato sin cambios para horas normales
    expect(buildQueretaroIso("2026-12-08", 9)).toBe("2026-12-08T09:00:00-06:00");
  });

  it("formatHourLabel y extractDateAndHoursFromBooking muestran 02:00, no 26:00", () => {
    expect(formatHourLabel(26)).toBe("02:00");
    const info = extractDateAndHoursFromBooking({
      starts_at: buildQueretaroIso("2026-12-08", 22),
      ends_at: buildQueretaroIso("2026-12-08", 26),
    });
    expect(info.dateStr).toBe("2026-12-08");
    expect(info.startLabel).toBe("22:00");
    expect(info.endLabel).toBe("02:00");
  });

  it("una reserva manual 22:00 + 6 h se guarda con fechas válidas", () => {
    const res = createNewBooking({
      bandName: "Sesión Nocturna",
      phone: "4421234567",
      dateStr: "2027-01-15",
      startHour: 22,
      hours: 6,
      source: "admin",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.booking.starts_at).toBe("2027-01-15T22:00:00-06:00");
      expect(res.booking.ends_at).toBe("2027-01-16T04:00:00-06:00");
    }
  });

  it("createNewBooking rechaza fechas inválidas en lugar de guardar una reserva rota", () => {
    const res = createNewBooking({
      bandName: "Banda",
      phone: "4421234567",
      dateStr: "2026-13-45",
      startHour: 18,
      hours: 2,
    });
    expect(res.ok).toBe(false);

    const zeroHours = createNewBooking({
      bandName: "Banda",
      phone: "4421234567",
      dateStr: "2027-01-15",
      startHour: 18,
      hours: 0,
    });
    expect(zeroHours.ok).toBe(false);
  });
});

describe("ajuste pendingTtlHours", () => {
  it("una reserva pending de hace 30 h sigue apartando el horario si el TTL es 48 h", () => {
    const nowMs = Date.parse("2026-12-07T12:00:00-06:00");
    const pending: BookingRow = {
      ...baseBooking,
      created_at: new Date(nowMs - 30 * 3600 * 1000).toISOString(),
    };

    const withDefaultTtl = getDaySlotsAvailability({
      dateStr: "2026-12-08",
      bookings: [pending],
      nowMs,
    });
    expect(withDefaultTtl.find((s) => s.hour === 18)?.available).toBe(true);

    const withLongTtl = getDaySlotsAvailability({
      dateStr: "2026-12-08",
      bookings: [pending],
      nowMs,
      pendingTtlHours: 48,
    });
    expect(withLongTtl.find((s) => s.hour === 18)?.available).toBe(false);
  });
});

describe("bookingRowSchema (validación de /api/calendar/sync)", () => {
  it("acepta una reserva válida", () => {
    expect(bookingRowSchema.safeParse(baseBooking).success).toBe(true);
  });

  it("rechaza reservas incompletas o con fechas inválidas", () => {
    expect(
      bookingRowSchema.safeParse({ code: "X", status: "pending" }).success,
    ).toBe(false);
    expect(
      bookingRowSchema.safeParse({ ...baseBooking, starts_at: "mañana" }).success,
    ).toBe(false);
    expect(
      bookingRowSchema.safeParse({
        ...baseBooking,
        ends_at: baseBooking.starts_at,
      }).success,
    ).toBe(false);
  });
});

describe("Google Calendar en modo live: protección de eventos ajenos", () => {
  const { privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });

  function setupLiveMode(eventResponse: { status: number; body?: unknown }) {
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "sa@test.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", privateKey);
    vi.stubEnv("GOOGLE_CALENDAR_ID", "sala@test.com");
    const calls: { url: string; method: string }[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      if (url.startsWith("https://oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
      }
      if (method === "GET") {
        return new Response(JSON.stringify(eventResponse.body ?? {}), {
          status: eventResponse.status,
        });
      }
      if (method === "DELETE") return new Response(null, { status: 204 });
      return new Response(JSON.stringify({ id: "nuevo-evento-123" }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    return calls;
  }

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("no borra un evento que no fue creado para esa reserva", async () => {
    const calls = setupLiveMode({
      status: 200,
      body: { id: "evento-personal", extendedProperties: { private: {} } },
    });
    const res = await syncBookingToGoogleCalendar({
      ...baseBooking,
      status: "cancelled",
      google_event_id: "evento-personal",
    });
    expect(res.ok).toBe(false);
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  });

  it("borra el evento cuando pertenece a la reserva", async () => {
    const calls = setupLiveMode({
      status: 200,
      body: { extendedProperties: { private: { ulularCode: baseBooking.code } } },
    });
    const res = await syncBookingToGoogleCalendar({
      ...baseBooking,
      status: "cancelled",
      google_event_id: "evt-ulular",
    });
    expect(res.ok).toBe(true);
    expect(calls.some((c) => c.method === "DELETE")).toBe(true);
  });

  it("si el evento fue borrado a mano en Google Calendar, lo vuelve a crear", async () => {
    const calls = setupLiveMode({ status: 404 });
    const res = await syncBookingToGoogleCalendar({
      ...baseBooking,
      status: "confirmed",
      google_event_id: "evt-borrado",
    });
    expect(res.ok).toBe(true);
    expect(res.googleEventId).toBe("nuevo-evento-123");
    expect(calls.some((c) => c.method === "POST" && c.url.endsWith("/events"))).toBe(true);
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
  });
});
