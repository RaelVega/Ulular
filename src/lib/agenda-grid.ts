/**
 * Lógica pura del minicalendario semanal (sitio público y panel).
 * Todas las fechas son `YYYY-MM-DD` en hora de Querétaro (UTC-6, sin horario de verano).
 */
import {
  extractDateAndHoursFromBooking,
  getDayKeyFromDateStr,
  getDaySlotsAvailability,
} from "./bookings-engine";
import { DEFAULT_OPEN_HOURS, type DayKey, type OpenHoursMap } from "./constants";
import type { BlackoutDateRow, BookingRow, BookingStatus } from "./supabase/types";

export interface Interval {
  start: string;
  end: string;
}

const WEEKDAY_SHORT: Record<DayKey, string> = {
  mon: "LUN",
  tue: "MAR",
  wed: "MIÉ",
  thu: "JUE",
  fri: "VIE",
  sat: "SÁB",
  sun: "DOM",
};

const MONTH_SHORT = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days, 12));
  return dt.toISOString().slice(0, 10);
}

/** Lunes de la semana que contiene `dateStr`. */
export function weekStartMonday(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = new Date(Date.UTC(y!, m! - 1, d!, 12)).getUTCDay(); // 0 = domingo
  return addDaysToDateStr(dateStr, dow === 0 ? -6 : 1 - dow);
}

export function todayQueretaroDateStr(nowMs = Date.now()): string {
  return new Date(nowMs - 6 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Rango de horas a dibujar: de la apertura más temprana al cierre más tardío. */
export function getGridHourRange(openHours: OpenHoursMap = DEFAULT_OPEN_HOURS): {
  start: number;
  end: number;
} {
  let start = 24;
  let end = 0;
  for (const ranges of Object.values(openHours)) {
    for (const [open, close] of ranges ?? []) {
      const o = Number(open.split(":")[0]);
      const c = Number(close.split(":")[0]);
      if (Number.isNaN(o) || Number.isNaN(c) || c <= o) continue;
      start = Math.min(start, o);
      end = Math.max(end, c);
    }
  }
  return start < end ? { start, end } : { start: 11, end: 23 };
}

export interface GridDay {
  dateStr: string;
  dayKey: DayKey;
  weekdayShort: string;
  dayNum: number;
  monthShort: string;
  isToday: boolean;
}

export function buildGridDays(startDate: string, days: number, nowMs = Date.now()): GridDay[] {
  const today = todayQueretaroDateStr(nowMs);
  return Array.from({ length: days }, (_, i) => {
    const dateStr = addDaysToDateStr(startDate, i);
    const dayKey = getDayKeyFromDateStr(dateStr);
    const [, m, d] = dateStr.split("-").map(Number);
    return {
      dateStr,
      dayKey,
      weekdayShort: WEEKDAY_SHORT[dayKey],
      dayNum: d!,
      monthShort: MONTH_SHORT[m! - 1] ?? "",
      isToday: dateStr === today,
    };
  });
}

// ─── Vista pública: estado de cada hora ──────────────────────────────────────

export type PublicCellState =
  | "free"
  | "occupied"
  | "blocked"
  | "past"
  | "closed"
  | "out_of_range";

export interface PublicGridDay extends GridDay {
  /** Lunes y días sin horario: solo con reserva anticipada por WhatsApp. */
  closed: boolean;
  cells: { hour: number; state: PublicCellState }[];
}

export function buildPublicWeekGrid(params: {
  startDate: string;
  days?: number;
  openHours?: OpenHoursMap;
  occupied: Interval[];
  blocked: Interval[];
  pendingTtlHours?: number;
  /** Último día reservable (`maxDaysAhead`). */
  maxDateStr?: string;
  nowMs?: number;
}): { hours: number[]; days: PublicGridDay[] } {
  const {
    startDate,
    days = 7,
    openHours = DEFAULT_OPEN_HOURS,
    occupied,
    blocked,
    pendingTtlHours,
    maxDateStr,
    nowMs = Date.now(),
  } = params;
  const range = getGridHourRange(openHours);
  const hours = Array.from({ length: range.end - range.start }, (_, i) => range.start + i);
  const today = todayQueretaroDateStr(nowMs);

  const gridDays = buildGridDays(startDate, days, nowMs).map((day): PublicGridDay => {
    const slots = getDaySlotsAvailability({
      dateStr: day.dateStr,
      openHours,
      bookings: [],
      occupiedIntervals: occupied,
      freeBusyIntervals: blocked,
      pendingTtlHours,
      nowMs,
    });
    const byHour = new Map(slots.map((s) => [s.hour, s]));
    const outOfRange = day.dateStr < today || (maxDateStr !== undefined && day.dateStr > maxDateStr);
    return {
      ...day,
      closed: slots.length === 0,
      cells: hours.map((hour) => {
        const slot = byHour.get(hour);
        let state: PublicCellState;
        if (!slot) state = "closed";
        else if (slot.reason === "past") state = "past";
        else if (outOfRange) state = "out_of_range";
        else if (slot.available) state = "free";
        else state = slot.reason === "occupied" ? "occupied" : "blocked";
        return { hour, state };
      }),
    };
  });

  return { hours, days: gridDays };
}

// ─── Vista del panel: bloques por banda ──────────────────────────────────────

/** Estados que se dibujan en el calendario del panel (cancelados/expirados no). */
export const AGENDA_VISIBLE_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "completed",
  "no_show",
];

export interface AgendaBlock {
  key: string;
  kind: "booking" | "blackout";
  /** Hora de inicio dentro de la cuadrícula (puede recortarse al rango visible). */
  startHour: number;
  endHour: number;
  booking?: BookingRow;
  blackout?: BlackoutDateRow;
  label: string;
  timeLabel: string;
}

export interface AgendaDay extends GridDay {
  blocks: AgendaBlock[];
}

function hourLabel(h: number): string {
  return `${String(((h % 24) + 24) % 24).padStart(2, "0")}:00`;
}

/** Hora local (Querétaro) de un instante ISO relativa a las 00:00 de `dateStr`. */
function hoursFromDayStart(iso: string, dateStr: string): number {
  const dayStartMs = Date.parse(`${dateStr}T00:00:00-06:00`);
  return (Date.parse(iso) - dayStartMs) / 3_600_000;
}

export function buildAgendaWeek(params: {
  startDate: string;
  days?: number;
  bookings: BookingRow[];
  blackouts: BlackoutDateRow[];
  openHours?: OpenHoursMap;
  nowMs?: number;
}): { hours: number[]; days: AgendaDay[] } {
  const { startDate, days = 7, bookings, blackouts, openHours, nowMs = Date.now() } = params;
  const range = getGridHourRange(openHours);
  // Si hay reservas fuera de horario (lunes, madrugada) se amplía la cuadrícula.
  let minHour = range.start;
  let maxHour = range.end;
  const gridDays = buildGridDays(startDate, days, nowMs);
  const dayIndex = new Map(gridDays.map((d, i) => [d.dateStr, i]));
  const blocksByDay: AgendaBlock[][] = gridDays.map(() => []);

  for (const b of bookings) {
    if (!AGENDA_VISIBLE_STATUSES.includes(b.status)) continue;
    const info = extractDateAndHoursFromBooking(b);
    const idx = dayIndex.get(info.dateStr);
    if (idx === undefined) continue;
    const endHour = info.endHour;
    minHour = Math.min(minHour, info.startHour);
    maxHour = Math.max(maxHour, Math.min(endHour, 24));
    blocksByDay[idx]!.push({
      key: `b-${b.id}`,
      kind: "booking",
      startHour: info.startHour,
      endHour,
      booking: b,
      label: b.band_name,
      timeLabel: `${hourLabel(info.startHour)}–${hourLabel(endHour)}`,
    });
  }

  for (const bl of blackouts) {
    gridDays.forEach((day, idx) => {
      const from = hoursFromDayStart(bl.starts_at, day.dateStr);
      const to = hoursFromDayStart(bl.ends_at, day.dateStr);
      if (to <= 0 || from >= 24) return;
      const startHour = Math.max(0, Math.floor(from));
      const endHour = Math.min(24, Math.ceil(to));
      if (endHour <= startHour) return;
      blocksByDay[idx]!.push({
        key: `x-${bl.id}-${day.dateStr}`,
        kind: "blackout",
        startHour,
        endHour,
        blackout: bl,
        label: bl.reason?.trim() || "Bloqueado",
        timeLabel: `${hourLabel(startHour)}–${hourLabel(endHour)}`,
      });
    });
  }

  const hours = Array.from({ length: maxHour - minHour }, (_, i) => minHour + i);
  return {
    hours,
    days: gridDays.map((day, idx) => ({
      ...day,
      blocks: blocksByDay[idx]!
        .map((bk) => ({
          ...bk,
          startHour: Math.max(bk.startHour, minHour),
          endHour: Math.min(bk.endHour, maxHour),
        }))
        .filter((bk) => bk.endHour > bk.startHour)
        .sort((a, b) => a.startHour - b.startHour),
    })),
  };
}

/** Horas reservadas e ingreso (pendiente + confirmado) de un conjunto de días. */
export function summarizeAgenda(days: AgendaDay[]): {
  sessions: number;
  hours: number;
  pending: number;
  revenue: number;
} {
  let sessions = 0;
  let hours = 0;
  let pending = 0;
  let revenue = 0;
  for (const day of days) {
    for (const bk of day.blocks) {
      if (bk.kind !== "booking" || !bk.booking) continue;
      if (bk.booking.status === "no_show") continue;
      sessions += 1;
      hours += bk.booking.hours ?? bk.endHour - bk.startHour;
      revenue += Number(bk.booking.total) || 0;
      if (bk.booking.status === "pending") pending += 1;
    }
  }
  return { sessions, hours, pending, revenue };
}
