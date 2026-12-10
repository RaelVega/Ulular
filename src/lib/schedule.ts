import { SCHEDULE_DISPLAY, type OpenHoursMap, type ScheduleDisplayRow } from "./constants";

/** Horas abiertas de un día (suma de sus rangos «HH:MM»). */
function hoursOpen(ranges: [string, string][]): number {
  return ranges.reduce((acc, [from, to]) => {
    const [fh = 0, fm = 0] = from.split(":").map(Number);
    const [th = 0, tm = 0] = to.split(":").map(Number);
    return acc + Math.max(0, th + tm / 60 - (fh + fm / 60));
  }, 0);
}

/**
 * Filas del horario público a partir de `open_hours` de los ajustes:
 * etiqueta «17:00 — 23:00» y altura de la barra del ecualizador
 * (12 h = 100 %). Un día sin rangos es «Solo con reserva anticipada».
 */
export function buildScheduleDisplay(openHours: OpenHoursMap): ScheduleDisplayRow[] {
  return SCHEDULE_DISPLAY.map((day) => {
    const ranges = (openHours[day.key] ?? []) as [string, string][];
    if (ranges.length === 0) {
      return {
        ...day,
        hoursLabel: "Solo con reserva anticipada",
        eqPercent: 18,
        byAppointmentOnly: true,
      };
    }
    return {
      ...day,
      hoursLabel: ranges.map(([a, b]) => `${a} — ${b}`).join(" · "),
      eqPercent: Math.min(100, Math.max(10, Math.round((hoursOpen(ranges) / 12) * 100))),
      byAppointmentOnly: false,
    };
  });
}
