import { afterEach, describe, expect, it, vi } from "vitest";
import { getSeedBookings } from "../bookings-store";
import { DEFAULT_OPEN_HOURS, type DayKey } from "../constants";

const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Día y hora en Querétaro (UTC−6, sin horario de verano). */
function qro(iso: string): { day: DayKey; hour: number } {
  const d = new Date(new Date(iso).getTime() - 6 * 3600 * 1000);
  return { day: DAY_KEYS[d.getUTCDay()]!, hour: d.getUTCHours() };
}

describe("reservas de muestra del modo demo", () => {
  afterEach(() => vi.useRealTimers());

  // Una semana completa: cubre que «mañana» caiga en cada día, incluido el lunes.
  for (let offset = 0; offset < 7; offset++) {
    it(`no se enciman y caben en el horario (día +${offset})`, () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.UTC(2026, 11, 21 + offset, 18)));
      const [a, b] = getSeedBookings();
      expect(a && b).toBeTruthy();
      const overlap = a!.starts_at < b!.ends_at && b!.starts_at < a!.ends_at;
      expect(overlap).toBe(false);
      for (const bk of [a!, b!]) {
        const start = qro(bk.starts_at);
        const end = qro(bk.ends_at);
        const ranges = DEFAULT_OPEN_HOURS[start.day];
        expect(ranges.length, `${bk.code} cae en ${start.day}`).toBeGreaterThan(0);
        const [open, close] = ranges[0]!.map((t) => Number(t.slice(0, 2)));
        expect(start.hour).toBeGreaterThanOrEqual(open!);
        expect(end.hour).toBeLessThanOrEqual(close!);
      }
    });
  }
});
