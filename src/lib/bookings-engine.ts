import { z } from "zod";
import {
  ADDRESS,
  DEFAULT_CANCEL_NOTICE_HOURS,
  DEFAULT_OPEN_HOURS,
  DEFAULT_PENDING_TTL_HOURS,
  DEFAULT_PRICE_PER_HOUR,
  type DayKey,
  type OpenHoursMap,
} from "./constants";
import type {
  BlackoutDateRow,
  BookingRow,
  BookingStatus,
} from "./supabase/types";

const DAY_KEYS_FROM_UTCDAY: DayKey[] = [
  "sun",
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
];

export interface HourSlotInfo {
  hour: number;
  startLabel: string; // "17:00"
  endLabel: string; // "18:00"
  startsAtIso: string;
  endsAtIso: string;
  available: boolean;
  reason?: "occupied" | "blackout" | "past";
  bookingBand?: string;
  bookingStatus?: BookingStatus;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatHourLabel(hour: number): string {
  // Las sesiones que cruzan medianoche (p. ej. 22:00 + 4 h) terminan en "02:00", no en "26:00".
  return `${pad2(((hour % 24) + 24) % 24)}:00`;
}

/**
 * Construye un ISO string con offset de Querétaro (-06:00).
 * Acepta horas >= 24 y las pasa al día siguiente (22 + 4 h → 02:00 del día
 * siguiente). Antes solo se manejaba 24 y cualquier hora mayor generaba un ISO
 * inválido (`T26:00:00`) que `Date.parse` convertía en NaN.
 */
export function buildQueretaroIso(dateStr: string, hour: number): string {
  const dayOffset = Math.floor(hour / 24);
  const hourOfDay = hour - dayOffset * 24;
  if (dayOffset === 0) {
    return `${dateStr}T${pad2(hourOfDay)}:00:00-06:00`;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(Date.UTC(y!, m! - 1, d! + dayOffset));
  const ty = target.getUTCFullYear();
  const tm = pad2(target.getUTCMonth() + 1);
  const td = pad2(target.getUTCDate());
  return `${ty}-${tm}-${td}T${pad2(hourOfDay)}:00:00-06:00`;
}

export function getDayKeyFromDateStr(dateStr: string): DayKey {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return "mon";
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return DAY_KEYS_FROM_UTCDAY[dt.getUTCDay()] ?? "mon";
}

export function isMondayDateStr(dateStr: string): boolean {
  return getDayKeyFromDateStr(dateStr) === "mon";
}

/**
 * ¿Ese día está «Cerrado (solo WhatsApp)» en Ajustes? (sin rangos de horario).
 * El panel decide: por defecto el lunes, pero la sala puede abrir o cerrar
 * cualquier día. Un día cerrado no tiene horarios en línea.
 */
export function isClosedDateStr(dateStr: string, openHours: OpenHoursMap): boolean {
  return (openHours[getDayKeyFromDateStr(dateStr)] ?? []).length === 0;
}

export function formatBookingDateHuman(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function extractDateAndHoursFromBooking(
  booking: Pick<BookingRow, "starts_at" | "ends_at">,
): {
  dateStr: string;
  startHour: number;
  endHour: number;
  startLabel: string;
  endLabel: string;
} {
  const startMs = Date.parse(booking.starts_at);
  const endMs = Date.parse(booking.ends_at);
  // Ajustar a UTC-6 (Querétaro)
  const qroOffsetMs = -6 * 60 * 60 * 1000;
  const startLocal = new Date(startMs + qroOffsetMs);

  const y = startLocal.getUTCFullYear();
  const m = pad2(startLocal.getUTCMonth() + 1);
  const d = pad2(startLocal.getUTCDate());
  const dateStr = `${y}-${m}-${d}`;

  const startHour = startLocal.getUTCHours();
  const durationHours = Math.max(
    1,
    Math.round((endMs - startMs) / (3600 * 1000)),
  );
  const endHour = startHour + durationHours;

  return {
    dateStr,
    startHour,
    endHour,
    startLabel: formatHourLabel(startHour),
    endLabel: formatHourLabel(endHour),
  };
}

/**
 * Expira automáticamente reservas en estado `pending` cuyo tiempo de vida
 * (`pendingTtlHours`, por defecto 24 h) ya venció sin confirmación.
 */
export function expireStalePendingBookings(
  bookings: BookingRow[],
  nowMs: number = Date.now(),
  pendingTtlHours: number = DEFAULT_PENDING_TTL_HOURS,
): { bookings: BookingRow[]; changed: boolean } {
  const ttlMs = pendingTtlHours * 3600 * 1000;
  let changed = false;

  const updated = bookings.map((b) => {
    if (b.status !== "pending") return b;
    const createdMs = Date.parse(b.created_at);
    if (!Number.isNaN(createdMs) && nowMs - createdMs > ttlMs) {
      changed = true;
      return { ...b, status: "expired" as const };
    }
    return b;
  });

  return { bookings: updated, changed };
}

/**
 * Calcula los bloques de 1 hora de un día (`YYYY-MM-DD`) cruzando horarios de
 * apertura, reservas activas (`pending` vigentes y `confirmed`) y bloqueos.
 */
export function getDaySlotsAvailability(params: {
  dateStr: string;
  openHours?: OpenHoursMap;
  bookings: BookingRow[];
  blackouts?: BlackoutDateRow[];
  freeBusyIntervals?: { start: string; end: string }[];
  /**
   * Horarios ya apartados sin datos de la banda (modo Supabase: la API pública
   * de disponibilidad nunca expone nombres ni teléfonos).
   */
  occupiedIntervals?: { start: string; end: string }[];
  nowMs?: number;
  /** Horas que una reserva `pending` aparta el horario (ajuste `pendingTtlHours`). */
  pendingTtlHours?: number;
}): HourSlotInfo[] {
  const {
    dateStr,
    openHours = DEFAULT_OPEN_HOURS,
    bookings,
    blackouts = [],
    freeBusyIntervals = [],
    occupiedIntervals = [],
    nowMs = Date.now(),
    pendingTtlHours = DEFAULT_PENDING_TTL_HOURS,
  } = params;

  const dayKey = getDayKeyFromDateStr(dateStr);
  const ranges = openHours[dayKey] ?? [];
  if (ranges.length === 0) return [];

  const { bookings: freshBookings } = expireStalePendingBookings(
    bookings,
    nowMs,
    pendingTtlHours,
  );
  const activeBookings = freshBookings.filter(
    (b) => b.status === "pending" || b.status === "confirmed",
  );

  const slots: HourSlotInfo[] = [];

  for (const [openStr, closeStr] of ranges) {
    const startH = Number(openStr.split(":")[0]);
    const endH = Number(closeStr.split(":")[0]);
    if (Number.isNaN(startH) || Number.isNaN(endH) || endH <= startH) continue;

    for (let h = startH; h < endH; h++) {
      const startsAtIso = buildQueretaroIso(dateStr, h);
      const endsAtIso = buildQueretaroIso(dateStr, h + 1);
      const slotStartMs = Date.parse(startsAtIso);
      const slotEndMs = Date.parse(endsAtIso);

      // 1. Verificar si ya pasó la hora
      if (slotStartMs <= nowMs) {
        slots.push({
          hour: h,
          startLabel: formatHourLabel(h),
          endLabel: formatHourLabel(h + 1),
          startsAtIso,
          endsAtIso,
          available: false,
          reason: "past",
        });
        continue;
      }

      // 2. Verificar cruce con reservas activas
      const overlappingBooking = activeBookings.find((b) => {
        const bStart = Date.parse(b.starts_at);
        const bEnd = Date.parse(b.ends_at);
        return bStart < slotEndMs && bEnd > slotStartMs;
      });

      const overlappingOccupied = occupiedIntervals.some((iv) => {
        const ivStart = Date.parse(iv.start);
        const ivEnd = Date.parse(iv.end);
        return ivStart < slotEndMs && ivEnd > slotStartMs;
      });

      if (overlappingBooking || overlappingOccupied) {
        slots.push({
          hour: h,
          startLabel: formatHourLabel(h),
          endLabel: formatHourLabel(h + 1),
          startsAtIso,
          endsAtIso,
          available: false,
          reason: "occupied",
          bookingBand: overlappingBooking?.band_name,
          bookingStatus: overlappingBooking?.status,
        });
        continue;
      }

      // 3. Verificar cruce con fechas bloqueadas (blackouts) o freeBusy de Google Calendar
      const overlappingBlackout = blackouts.find((bl) => {
        const blStart = Date.parse(bl.starts_at);
        const blEnd = Date.parse(bl.ends_at);
        return blStart < slotEndMs && blEnd > slotStartMs;
      });

      const overlappingFreeBusy = freeBusyIntervals.find((fb) => {
        const fbStart = Date.parse(fb.start);
        const fbEnd = Date.parse(fb.end);
        return fbStart < slotEndMs && fbEnd > slotStartMs;
      });

      if (overlappingBlackout || overlappingFreeBusy) {
        slots.push({
          hour: h,
          startLabel: formatHourLabel(h),
          endLabel: formatHourLabel(h + 1),
          startsAtIso,
          endsAtIso,
          available: false,
          reason: "blackout",
        });
        continue;
      }

      slots.push({
        hour: h,
        startLabel: formatHourLabel(h),
        endLabel: formatHourLabel(h + 1),
        startsAtIso,
        endsAtIso,
        available: true,
      });
    }
  }

  return slots;
}

/**
 * Dado el arreglo de bloques del día y una hora inicial `startHour`,
 * devuelve cuántas horas continuas se pueden reservar como máximo sin chocar
 * con un bloque ocupado ni con el cierre de la sala.
 */
export function getMaxConsecutiveHours(
  slots: HourSlotInfo[],
  startHour: number,
): number {
  const startIdx = slots.findIndex((s) => s.hour === startHour && s.available);
  if (startIdx === -1) return 0;

  let count = 1;
  for (let i = startIdx + 1; i < slots.length; i++) {
    const prev = slots[i - 1]!;
    const curr = slots[i]!;
    if (curr.available && curr.hour === prev.hour + 1) {
      count++;
    } else {
      break;
    }
  }
  return count;
}

export function calculateBookingTotal(
  hours: number,
  pricePerHour: number = DEFAULT_PRICE_PER_HOUR,
): number {
  return Math.max(1, Math.floor(hours)) * pricePerHour;
}

/**
 * Código público de la reserva. Son 6 caracteres (antes 4): con Supabase el
 * código abre la página de estado de cualquier dispositivo, y 32^4 ≈ 1 M
 * combinaciones se podían recorrer por fuerza bruta.
 */
export function generateBookingCode(length: number = 6): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  // 32 caracteres → 256 / 32 exacto, sin sesgo de módulo.
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < length; i++) {
    suffix += chars[bytes[i]! % chars.length];
  }
  return `UL-${suffix}`;
}

export function evaluateCancellationStatus(
  startsAtIso: string,
  nowMs: number = Date.now(),
  cancelNoticeHours: number = DEFAULT_CANCEL_NOTICE_HOURS,
): "cancelled" | "late_cancel" {
  const startMs = Date.parse(startsAtIso);
  const diffHours = (startMs - nowMs) / (3600 * 1000);
  return diffHours >= cancelNoticeHours ? "cancelled" : "late_cancel";
}

export const BAND_NAME_MAX = 80;
export const CONTACT_NAME_MAX = 80;
export const NOTES_MAX = 300;

/** Mensaje en español cuando falta el campo o llega con otro tipo (Zod 4: `error`). */
const req = (message: string) => ({ error: message });

export const bookingFormSchema = z.object({
  bandName: z
    .string(req("Escribe el nombre de tu banda o proyecto."))
    .trim()
    .min(2, "Escribe el nombre de tu banda o proyecto.")
    .max(BAND_NAME_MAX, `El nombre de la banda admite hasta ${BAND_NAME_MAX} caracteres.`),
  contactName: z
    .string(req("Revisa el nombre de contacto."))
    .trim()
    .max(CONTACT_NAME_MAX, `El nombre de contacto admite hasta ${CONTACT_NAME_MAX} caracteres.`)
    .optional(),
  phone: z
    .string(req("Ingresa un número de WhatsApp válido de 10 dígitos."))
    .trim()
    .max(25, "Ingresa un número de WhatsApp válido de 10 dígitos.")
    .refine(
      (val) => {
        const digits = val.replace(/\D/g, "");
        return digits.length >= 10 && digits.length <= 13;
      },
      { error: "Ingresa un número de WhatsApp válido de 10 dígitos." },
    ),
  dateStr: z
    .string(req("Selecciona una fecha válida."))
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Selecciona una fecha válida."),
  startHour: z.number(req("Selecciona una hora de entrada.")).int().min(0).max(23),
  hours: z
    .number(req("Selecciona cuántas horas quieres."))
    .int()
    .min(1, "Mínimo 1 hora.")
    .max(12, "Máximo 12 horas por reserva."),
  notes: z.string().trim().max(NOTES_MAX, `Las notas admiten hasta ${NOTES_MAX} caracteres.`).optional(),
  acceptRules: z.literal(true, {
    error: "Debes aceptar los lineamientos de la sala para reservar.",
  }),
});

export type BookingFormInput = z.infer<typeof bookingFormSchema>;

/**
 * Validación de servidor para una reserva completa (`BookingRow`) recibida
 * desde el cliente, p. ej. en `/api/calendar/sync`.
 */
export const bookingRowSchema = z
  .object({
    id: z.string().min(1).max(64),
    code: z.string().regex(/^UL-[0-9A-Z]{4,8}$/, "Código de reserva inválido."),
    band_name: z.string().trim().min(1).max(200),
    contact_name: z.string().max(120).nullable(),
    phone: z.string().max(20),
    starts_at: z.iso.datetime({ offset: true }),
    ends_at: z.iso.datetime({ offset: true }),
    hours: z.number().int().min(1).max(24),
    total: z.number().nonnegative(),
    paid: z.boolean(),
    status: z.enum([
      "pending",
      "confirmed",
      "cancelled",
      "late_cancel",
      "expired",
      "no_show",
      "completed",
    ]),
    notes: z.string().max(1000).nullable(),
    admin_notes: z.string().max(1000).nullable(),
    google_event_id: z.string().max(1024).nullable(),
    source: z.enum(["web", "admin"]),
    created_at: z.string().max(64),
  })
  .refine((b) => Date.parse(b.ends_at) > Date.parse(b.starts_at), {
    error: "La hora de fin debe ser posterior al inicio.",
    path: ["ends_at"],
  });

/**
 * Genera el contenido de archivo `.ics` (iCalendar) para agregar el ensayo
 * a Apple Calendar, Google Calendar u Outlook.
 */
export function buildBookingIcsContent(booking: BookingRow): string {
  const toIcsUtc = (iso: string) => {
    const d = new Date(Date.parse(iso));
    return d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  };

  const dtStart = toIcsUtc(booking.starts_at);
  const dtEnd = toIcsUtc(booking.ends_at);
  const dtStamp = toIcsUtc(new Date().toISOString());
  const location = `${ADDRESS.street}, ${ADDRESS.neighborhood}, ${ADDRESS.city}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ulular Sala de Ensayo//Reservas//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:ulular-${booking.code}@ulular.mx`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:Ensayo en Ulular · ${booking.band_name} (${booking.code})`,
    `DESCRIPTION:Código: ${booking.code}\\nTotal: $${booking.total} MXN\\nRecuerda: pago antes de entrar y 15 min de tolerancia.`,
    `LOCATION:${location}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
