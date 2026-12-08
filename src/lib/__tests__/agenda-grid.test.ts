import { describe, expect, it } from "vitest";
import {
  addDaysToDateStr,
  buildAgendaWeek,
  buildPublicWeekGrid,
  getGridHourRange,
  summarizeAgenda,
  weekStartMonday,
} from "../agenda-grid";
import type { BlackoutDateRow, BookingRow } from "../supabase/types";

// Lunes 7 dic 2026, 10:00 en Querétaro.
const NOW = Date.parse("2026-12-07T10:00:00-06:00");

function booking(over: Partial<BookingRow>): BookingRow {
  return {
    id: "id-1",
    code: "UL-AAAAAA",
    band_name: "Los Ejemplo",
    contact_name: null,
    phone: "4420000000",
    starts_at: "2026-12-09T18:00:00-06:00",
    ends_at: "2026-12-09T20:00:00-06:00",
    hours: 2,
    total: 300,
    paid: false,
    status: "confirmed",
    notes: null,
    admin_notes: null,
    google_event_id: null,
    source: "web",
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  };
}

describe("fechas de la semana", () => {
  it("calcula el lunes de la semana y suma días cruzando meses", () => {
    expect(weekStartMonday("2026-12-09")).toBe("2026-12-07");
    expect(weekStartMonday("2026-12-13")).toBe("2026-12-07"); // domingo
    expect(weekStartMonday("2026-12-07")).toBe("2026-12-07");
    expect(addDaysToDateStr("2026-12-30", 3)).toBe("2027-01-02");
  });

  it("toma de la apertura más temprana al cierre más tardío", () => {
    expect(getGridHourRange()).toEqual({ start: 11, end: 23 });
  });
});

describe("buildPublicWeekGrid (sitio público)", () => {
  const grid = buildPublicWeekGrid({
    startDate: "2026-12-07",
    occupied: [{ start: "2026-12-09T18:00:00-06:00", end: "2026-12-09T20:00:00-06:00" }],
    blocked: [{ start: "2026-12-10T17:00:00-06:00", end: "2026-12-10T19:00:00-06:00" }],
    maxDateStr: "2026-12-12",
    nowMs: NOW,
  });
  const day = (date: string) => grid.days.find((d) => d.dateStr === date)!;
  const cell = (date: string, hour: number) => day(date).cells.find((c) => c.hour === hour)!.state;

  it("dibuja 7 días y las horas 11–22", () => {
    expect(grid.days).toHaveLength(7);
    expect(grid.hours[0]).toBe(11);
    expect(grid.hours.at(-1)).toBe(22);
  });

  it("lunes cerrado (solo por WhatsApp)", () => {
    expect(day("2026-12-07").closed).toBe(true);
    expect(cell("2026-12-07", 18)).toBe("closed");
  });

  it("marca ocupado, bloqueado, libre y fuera de horario", () => {
    expect(cell("2026-12-09", 18)).toBe("occupied");
    expect(cell("2026-12-09", 19)).toBe("occupied");
    expect(cell("2026-12-09", 20)).toBe("free");
    expect(cell("2026-12-10", 17)).toBe("blocked");
    expect(cell("2026-12-09", 12)).toBe("closed"); // miércoles abre a las 17
  });

  it("no ofrece días después del máximo permitido", () => {
    expect(cell("2026-12-13", 12)).toBe("out_of_range");
  });

  it("no expone datos de bandas, solo estados", () => {
    expect(JSON.stringify(grid)).not.toContain("Ejemplo");
  });
});

describe("buildAgendaWeek (panel)", () => {
  const blackout: BlackoutDateRow = {
    id: 9,
    starts_at: "2026-12-11T17:00:00-06:00",
    ends_at: "2026-12-11T19:00:00-06:00",
    reason: "Mantenimiento",
    created_at: "2026-12-01T00:00:00Z",
  };
  const week = buildAgendaWeek({
    startDate: "2026-12-07",
    bookings: [
      booking({}),
      booking({ id: "id-2", status: "pending", band_name: "Pendientes", starts_at: "2026-12-12T12:00:00-06:00", ends_at: "2026-12-12T15:00:00-06:00", hours: 3, total: 450 }),
      booking({ id: "id-3", status: "cancelled", band_name: "Cancelada" }),
      booking({ id: "id-4", band_name: "Otra semana", starts_at: "2026-12-20T12:00:00-06:00", ends_at: "2026-12-20T13:00:00-06:00" }),
    ],
    blackouts: [blackout],
    nowMs: NOW,
  });
  const blocks = (date: string) => week.days.find((d) => d.dateStr === date)!.blocks;

  it("coloca cada banda en su día y horario", () => {
    expect(blocks("2026-12-09")).toEqual([
      expect.objectContaining({ label: "Los Ejemplo", startHour: 18, endHour: 20, timeLabel: "18:00–20:00" }),
    ]);
    expect(blocks("2026-12-12")[0]).toMatchObject({ label: "Pendientes", startHour: 12, endHour: 15 });
  });

  it("omite canceladas y reservas de otra semana", () => {
    const labels = week.days.flatMap((d) => d.blocks.map((b) => b.label));
    expect(labels).not.toContain("Cancelada");
    expect(labels).not.toContain("Otra semana");
  });

  it("incluye bloqueos con su motivo", () => {
    expect(blocks("2026-12-11")).toEqual([
      expect.objectContaining({ kind: "blackout", label: "Mantenimiento", startHour: 17, endHour: 19 }),
    ]);
  });

  it("amplía la cuadrícula para reservas fuera de horario", () => {
    const early = buildAgendaWeek({
      startDate: "2026-12-07",
      bookings: [booking({ starts_at: "2026-12-07T09:00:00-06:00", ends_at: "2026-12-07T11:00:00-06:00" })],
      blackouts: [],
      nowMs: NOW,
    });
    expect(early.hours[0]).toBe(9);
  });

  it("resume sesiones, horas, pendientes e ingreso", () => {
    expect(summarizeAgenda(week.days)).toEqual({ sessions: 2, hours: 5, pending: 1, revenue: 750 });
  });
});
