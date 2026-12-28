import { describe, expect, it } from "vitest";
import { buildQueretaroIso } from "../bookings-engine";
import {
  eventRowToUlularEvent,
  settingsRowToSiteSettings,
  ulularEventToEventRow,
} from "../data/mappers";
import {
  cancelPublicBooking,
  createPublicBooking,
  getDayAvailability,
  getPublicBookingByCode,
  type BookingsBackend,
  type CalendarPort,
  type Interval,
} from "../server/booking-service";
import type { BlackoutDateRow, BookingRow, EventRow } from "../supabase/types";
import type { OpenHoursMap } from "../constants";

// Martes 8 dic 2026, 10:00 en Querétaro.
const NOW = Date.parse("2026-12-08T10:00:00-06:00");

/** BD en memoria que imita a Supabase, incluido el EXCLUDE anti-traslape. */
function createFakeBackend(
  opts: { pricePerHour?: number; blackouts?: BlackoutDateRow[]; openHours?: OpenHoursMap } = {},
) {
  const rows: BookingRow[] = [];
  let seq = 0;
  const overlaps = (a: { starts_at: string; ends_at: string }, b: { starts_at: string; ends_at: string }) =>
    Date.parse(a.starts_at) < Date.parse(b.ends_at) && Date.parse(a.ends_at) > Date.parse(b.starts_at);
  const isActive = (b: BookingRow) => b.status === "pending" || b.status === "confirmed";

  const backend: BookingsBackend = {
    async getSettings() {
      return {
        price_per_hour: opts.pricePerHour ?? 150,
        pending_ttl_hours: 24,
        cancel_notice_hours: 24,
        ...(opts.openHours ? { open_hours: opts.openHours } : {}),
      };
    },
    async expireStalePending() {
      const expired: BookingRow[] = [];
      for (const b of rows) {
        if (b.status === "pending" && NOW - Date.parse(b.created_at) > 24 * 3600 * 1000) {
          b.status = "expired";
          expired.push({ ...b });
        }
      }
      return expired;
    },
    async listActiveOverlapping(from, to) {
      return rows.filter((b) => isActive(b) && overlaps(b, { starts_at: from, ends_at: to }));
    },
    async listBlackoutsOverlapping() {
      return opts.blackouts ?? [];
    },
    async countActivePendingForPhone(phone) {
      return rows.filter((b) => b.phone === phone && b.status === "pending").length;
    },
    async insertBooking(row) {
      if (rows.some((b) => b.code === row.code)) {
        return { ok: false, reason: "duplicate_code", message: "dup" };
      }
      if (isActive(row as BookingRow) && rows.some((b) => isActive(b) && overlaps(b, row))) {
        return { ok: false, reason: "overlap", message: "23P01" };
      }
      const booking: BookingRow = {
        ...row,
        id: `00000000-0000-0000-0000-${String(++seq).padStart(12, "0")}`,
        hours: (Date.parse(row.ends_at) - Date.parse(row.starts_at)) / 3600000,
        created_at: new Date(NOW).toISOString(),
      };
      rows.push(booking);
      return { ok: true, booking: { ...booking } };
    },
    async findByCode(code) {
      return rows.find((b) => b.code === code) ?? null;
    },
    async findById(id) {
      return rows.find((b) => b.id === id) ?? null;
    },
    async updateBooking(id, patch, onlyIfStatusIn) {
      const b = rows.find((r) => r.id === id);
      if (!b || (onlyIfStatusIn && !onlyIfStatusIn.includes(b.status))) return null;
      Object.assign(b, patch);
      return { ...b };
    },
  };
  return { backend, rows };
}

function createFakeCalendar(busy: Interval[] = []) {
  const synced: string[] = [];
  const calendar: CalendarPort = {
    async sync(b) {
      synced.push(`${b.code}:${b.status}`);
      const remove = !["pending", "confirmed", "completed"].includes(b.status);
      return {
        ok: true,
        mode: "simulated",
        action: remove ? "delete" : "upsert",
        googleEventId: remove ? null : `gcal-sim-${b.code.toLowerCase()}`,
        summary: b.code,
      };
    },
    async freeBusy() {
      return busy;
    },
  };
  return { calendar, synced };
}

const validInput = {
  bandName: "Los Ecos",
  phone: "442 111 2233",
  dateStr: "2026-12-09", // miércoles: 17–23
  startHour: 18,
  hours: 2,
  acceptRules: true,
};

describe("createPublicBooking (servidor)", () => {
  it("crea la reserva con precio y código calculados en el servidor", async () => {
    const { backend, rows } = createFakeBackend({ pricePerHour: 200 });
    const { calendar, synced } = createFakeCalendar();
    const res = await createPublicBooking(backend, calendar, { ...validInput, total: 1 }, NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.booking.total).toBe(400);
    expect(res.booking.code).toMatch(/^UL-[0-9A-Z]{6}$/);
    expect(res.booking.phone).toBe("4421112233");
    expect(res.booking.status).toBe("pending");
    expect(res.booking.starts_at).toBe(buildQueretaroIso("2026-12-09", 18));
    expect(rows[0]?.google_event_id).toBe(`gcal-sim-${res.booking.code.toLowerCase()}`);
    expect(synced).toEqual([`${res.booking.code}:pending`]);
  });

  it("rechaza un horario ya apartado (desde otro dispositivo)", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    expect((await createPublicBooking(backend, calendar, validInput, NOW)).ok).toBe(true);
    const second = await createPublicBooking(
      backend,
      calendar,
      { ...validInput, phone: "4429998877", startHour: 19, hours: 1 },
      NOW,
    );
    expect(second).toMatchObject({ ok: false, status: 409 });
  });

  it("si dos bandas llegan a la vez, el EXCLUDE de la BD decide (409)", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    // Simula la carrera: la validación previa no ve la otra reserva.
    const realList = backend.listActiveOverlapping;
    backend.listActiveOverlapping = async () => [];
    await createPublicBooking(backend, calendar, validInput, NOW);
    const raced = await createPublicBooking(backend, calendar, { ...validInput, phone: "4420000000" }, NOW);
    backend.listActiveOverlapping = realList;
    expect(raced).toMatchObject({ ok: false, status: 409 });
  });

  it("rechaza lunes, fuera de horario, pasado y más allá de 60 días", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    const cases = [
      { dateStr: "2026-12-14" }, // lunes
      { startHour: 22, hours: 2 }, // cierra a las 23
      { dateStr: "2026-12-08", startHour: 9, hours: 1 }, // antes de abrir
      { dateStr: "2026-12-07" }, // ayer
      { dateStr: "2027-03-01" }, // > 60 días
    ];
    for (const c of cases) {
      const res = await createPublicBooking(backend, calendar, { ...validInput, ...c }, NOW);
      expect(res.ok, JSON.stringify(c)).toBe(false);
    }
  });

  it("el horario del panel decide: lunes abierto se reserva, martes cerrado va a WhatsApp", async () => {
    // Así está hoy la BD de producción: lunes «Abierto» de 17 a 23.
    const week: [string, string][] = [["17:00", "23:00"]];
    const hours = { mon: week, tue: week, wed: week, thu: week, fri: week, sat: [["11:00", "23:00"]] as [string, string][], sun: [["11:00", "20:00"]] as [string, string][] };
    const { calendar } = createFakeCalendar();

    const open = createFakeBackend({ openHours: hours });
    const monday = await createPublicBooking(open.backend, calendar, { ...validInput, dateStr: "2026-12-14" }, NOW);
    expect(monday.ok).toBe(true);

    const closed = createFakeBackend({ openHours: { ...hours, tue: [] } });
    const tuesday = await createPublicBooking(closed.backend, calendar, { ...validInput, dateStr: "2026-12-15" }, NOW);
    expect(tuesday).toMatchObject({ ok: false, status: 400 });
    if (!tuesday.ok) expect(tuesday.error).toMatch(/WhatsApp/);
    expect(closed.rows).toHaveLength(0);
  });

  it("respeta bloqueos del panel y horarios ocupados en Google Calendar", async () => {
    const blackout: BlackoutDateRow = {
      id: 1,
      starts_at: buildQueretaroIso("2026-12-09", 18),
      ends_at: buildQueretaroIso("2026-12-09", 19),
      reason: "Mantenimiento",
      created_at: new Date(NOW).toISOString(),
    };
    const blocked = await createPublicBooking(
      createFakeBackend({ blackouts: [blackout] }).backend,
      createFakeCalendar().calendar,
      validInput,
      NOW,
    );
    expect(blocked.ok).toBe(false);

    const busy = await createPublicBooking(
      createFakeBackend().backend,
      createFakeCalendar([
        { start: buildQueretaroIso("2026-12-09", 19), end: buildQueretaroIso("2026-12-09", 20) },
      ]).calendar,
      validInput,
      NOW,
    );
    expect(busy.ok).toBe(false);
  });

  it("valida el formulario (reglas aceptadas, teléfono)", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    expect(await createPublicBooking(backend, calendar, { ...validInput, acceptRules: false }, NOW)).toMatchObject({ ok: false, status: 400 });
    expect(await createPublicBooking(backend, calendar, { ...validInput, phone: "123" }, NOW)).toMatchObject({ ok: false, status: 400 });
    expect(await createPublicBooking(backend, calendar, null, NOW)).toMatchObject({ ok: false, status: 400 });
  });

  it("limita a 3 reservas por confirmar por WhatsApp", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    for (const d of ["2026-12-09", "2026-12-10", "2026-12-11"]) {
      expect((await createPublicBooking(backend, calendar, { ...validInput, dateStr: d }, NOW)).ok).toBe(true);
    }
    const fourth = await createPublicBooking(backend, calendar, { ...validInput, dateStr: "2026-12-12" }, NOW);
    expect(fourth).toMatchObject({ ok: false, status: 429 });
  });
});

describe("disponibilidad pública", () => {
  it("expone horarios ocupados sin datos de la banda y omite los eventos propios de Calendar", async () => {
    const { backend } = createFakeBackend();
    const created = await createPublicBooking(backend, createFakeCalendar().calendar, validInput, NOW);
    if (!created.ok) throw new Error("setup");
    const ownEvent = { start: created.booking.starts_at, end: created.booking.ends_at };
    const external = { start: buildQueretaroIso("2026-12-09", 21), end: buildQueretaroIso("2026-12-09", 22) };
    const av = await getDayAvailability(backend, createFakeCalendar([ownEvent, external]).calendar, "2026-12-09");
    expect(av.occupied).toEqual([ownEvent]);
    expect(av.blocked).toEqual([external]);
    expect(JSON.stringify(av)).not.toContain("Los Ecos");
    expect(JSON.stringify(av)).not.toContain("4421112233");
  });

  it("expira pending vencidas y quita su evento del calendario", async () => {
    const { backend, rows } = createFakeBackend();
    const { calendar, synced } = createFakeCalendar();
    await createPublicBooking(backend, calendar, validInput, NOW);
    rows[0]!.created_at = new Date(NOW - 30 * 3600 * 1000).toISOString();
    const av = await getDayAvailability(backend, calendar, "2026-12-09");
    expect(rows[0]!.status).toBe("expired");
    expect(rows[0]!.google_event_id).toBeNull();
    expect(synced.at(-1)).toBe(`${rows[0]!.code}:expired`);
    expect(av.occupied).toEqual([]);
  });
});

describe("estado y cancelación por código", () => {
  it("la consulta pública oculta teléfono y notas", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    const res = await createPublicBooking(backend, calendar, { ...validInput, notes: "privado" }, NOW);
    if (!res.ok) throw new Error("setup");
    const pub = await getPublicBookingByCode(backend, calendar, res.booking.code.toLowerCase());
    expect(pub?.band_name).toBe("Los Ecos");
    expect(pub?.phone).toBe("");
    expect(pub?.notes).toBeNull();
    expect(pub?.id).toBe("");
    expect(await getPublicBookingByCode(backend, calendar, "UL-NOEXISTE")).toBeNull();
    expect(await getPublicBookingByCode(backend, calendar, "<script>")).toBeNull();
  });

  it("cancelar exige los últimos 4 dígitos del WhatsApp", async () => {
    const { backend } = createFakeBackend();
    const { calendar, synced } = createFakeCalendar();
    const res = await createPublicBooking(backend, calendar, validInput, NOW);
    if (!res.ok) throw new Error("setup");
    const code = res.booking.code;

    expect(await cancelPublicBooking(backend, calendar, code, undefined, NOW)).toMatchObject({ ok: false, status: 400 });
    expect(await cancelPublicBooking(backend, calendar, code, "9999", NOW)).toMatchObject({ ok: false, status: 403 });

    const ok = await cancelPublicBooking(backend, calendar, code, "2233", NOW);
    expect(ok).toMatchObject({ ok: true });
    if (ok.ok) {
      expect(ok.booking.status).toBe("cancelled"); // > 24 h antes
      expect(ok.booking.phone).toBe("");
    }
    expect(synced.at(-1)).toBe(`${code}:cancelled`);
    expect(await cancelPublicBooking(backend, calendar, code, "2233", NOW)).toMatchObject({ ok: false, status: 409 });
  });

  it("cancelar con menos de 24 h queda como late_cancel", async () => {
    const { backend } = createFakeBackend();
    const { calendar } = createFakeCalendar();
    const res = await createPublicBooking(backend, calendar, { ...validInput, dateStr: "2026-12-08" }, NOW);
    if (!res.ok) throw new Error("setup");
    const cancelled = await cancelPublicBooking(backend, calendar, res.booking.code, "2233", NOW);
    expect(cancelled.ok && cancelled.booking.status).toBe("late_cancel");
  });
});

describe("mappers BD ↔ app", () => {
  it("settings: numeric como string y links vacíos no borran los valores por defecto", () => {
    const s = settingsRowToSiteSettings({
      price_per_hour: "180" as unknown as number,
      social_links: { tiktok: "", instagram: "https://instagram.com/otra" } as never,
    });
    expect(s.pricePerHour).toBe(180);
    expect(s.socialLinks.tiktok).toContain("tiktok.com");
    expect(s.socialLinks.instagram).toBe("https://instagram.com/otra");
    expect(s.adminAccessPin).toBe("");
  });

  it("eventos: ida y vuelta conserva fecha y hora de Querétaro", () => {
    const row = ulularEventToEventRow({
      title: "Tocada",
      date: "2026-12-31",
      time: "23:30",
      venue: "Ulular",
      tag: "Tocada",
    });
    expect(row.starts_at).toBe("2026-12-31T23:30:00-06:00");
    const back = eventRowToUlularEvent({
      ...row,
      id: "e1",
      starts_at: "2027-01-01T05:30:00+00:00",
      created_at: "",
      updated_at: "",
    } as EventRow);
    expect(back.date).toBe("2026-12-31");
    expect(back.time).toBe("23:30");
  });
});
