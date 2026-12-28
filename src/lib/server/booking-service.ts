import {
  bookingFormSchema,
  buildQueretaroIso,
  calculateBookingTotal,
  evaluateCancellationStatus,
  generateBookingCode,
  getDaySlotsAvailability,
  isMondayDateStr,
  publicOpenHours,
} from "../bookings-engine";
import {
  normalizeBookingRow,
  settingsRowToSiteSettings,
  toPublicBooking,
  type SiteSettings,
} from "../data/mappers";
import type { SyncBookingResult } from "../google-calendar";
import type {
  BlackoutDateRow,
  BookingRow,
  BookingStatus,
  SettingsRow,
} from "../supabase/types";

/** Máximo de reservas `pending` activas por teléfono (anti-spam básico). */
export const MAX_ACTIVE_PENDING_PER_PHONE = 3;

export interface Interval {
  start: string;
  end: string;
}

export type InsertBookingResult =
  | { ok: true; booking: BookingRow }
  | { ok: false; reason: "overlap" | "duplicate_code" | "error"; message: string };

/** Acceso a datos que necesita el servicio (Supabase con service role en producción). */
export interface BookingsBackend {
  getSettings(): Promise<Partial<SettingsRow> | null>;
  /** Pasa a `expired` las `pending` vencidas y las devuelve. */
  expireStalePending(): Promise<BookingRow[]>;
  /** Reservas `pending`/`confirmed` que se cruzan con [from, to). */
  listActiveOverlapping(fromIso: string, toIso: string): Promise<BookingRow[]>;
  listBlackoutsOverlapping(fromIso: string, toIso: string): Promise<BlackoutDateRow[]>;
  countActivePendingForPhone(phoneDigits: string): Promise<number>;
  insertBooking(
    row: Omit<BookingRow, "id" | "hours" | "created_at">,
  ): Promise<InsertBookingResult>;
  findByCode(code: string): Promise<BookingRow | null>;
  findById(id: string): Promise<BookingRow | null>;
  /** Actualiza solo si el estado actual está en `onlyIfStatusIn` (si se da). */
  updateBooking(
    id: string,
    patch: Partial<Pick<BookingRow, "status" | "google_event_id">>,
    onlyIfStatusIn?: BookingStatus[],
  ): Promise<BookingRow | null>;
}

export interface CalendarPort {
  sync(booking: BookingRow): Promise<SyncBookingResult>;
  freeBusy(fromIso: string, toIso: string): Promise<Interval[]>;
}

export type ServiceResult<T> =
  | ({ ok: true } & T)
  | { ok: false; status: number; error: string };

/** Fecha `YYYY-MM-DD` de hoy (o +days) en Querétaro (UTC−6 fijo). */
export function queretaroDateStr(nowMs: number, plusDays = 0): string {
  const d = new Date(nowMs - 6 * 3600 * 1000 + plusDays * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

function dayWindow(dateStr: string, days = 1): { from: string; to: string } {
  // Hasta las 06:00 del día siguiente al último para cubrir sesiones que cruzan medianoche.
  return {
    from: buildQueretaroIso(dateStr, 0),
    to: buildQueretaroIso(dateStr, (days - 1) * 24 + 30),
  };
}

/** Máximo de días por consulta de disponibilidad (vista semanal + margen). */
export const MAX_AVAILABILITY_DAYS = 14;

/**
 * Sincroniza con Google Calendar y guarda el id del evento si cambió.
 * Nunca lanza: un fallo de Calendar no debe tumbar la reserva.
 */
export async function syncAndPersist(
  backend: BookingsBackend,
  calendar: CalendarPort,
  booking: BookingRow,
): Promise<SyncBookingResult | null> {
  try {
    const res = await calendar.sync(booking);
    if (res.ok && (res.googleEventId ?? null) !== (booking.google_event_id ?? null)) {
      await backend.updateBooking(booking.id, { google_event_id: res.googleEventId ?? null });
    }
    return res;
  } catch {
    return null;
  }
}

/** Expira `pending` vencidas y quita sus eventos `[PENDIENTE]` del calendario. */
export async function expireAndCleanUp(
  backend: BookingsBackend,
  calendar: CalendarPort,
): Promise<void> {
  const expired = await backend.expireStalePending();
  await Promise.allSettled(
    expired
      .filter((b) => b.google_event_id)
      .map((b) => syncAndPersist(backend, calendar, b)),
  );
}

export interface DayAvailability {
  date: string;
  /** Días consultados a partir de `date` (1 = solo ese día). */
  days: number;
  settings: Pick<
    SiteSettings,
    | "pricePerHour"
    | "minHours"
    | "maxDaysAhead"
    | "pendingTtlHours"
    | "cancelNoticeHours"
    | "openHours"
  >;
  /** Horarios apartados por reservas (sin datos de la banda). */
  occupied: Interval[];
  /** Bloqueos del panel + horarios ocupados en Google Calendar. */
  blocked: Interval[];
}

export async function getDayAvailability(
  backend: BookingsBackend,
  calendar: CalendarPort,
  dateStr: string,
  days = 1,
): Promise<DayAvailability> {
  await expireAndCleanUp(backend, calendar);
  const settings = settingsRowToSiteSettings(await backend.getSettings());
  const span = Math.min(MAX_AVAILABILITY_DAYS, Math.max(1, Math.trunc(days) || 1));
  const { from, to } = dayWindow(dateStr, span);
  const [bookings, blackouts, busy] = await Promise.all([
    backend.listActiveOverlapping(from, to),
    backend.listBlackoutsOverlapping(from, to),
    calendar.freeBusy(from, to).catch(() => [] as Interval[]),
  ]);

  // Los eventos que la propia sala creó en Calendar ya cuentan como reserva.
  const occupied = bookings.map((b) => ({ start: b.starts_at, end: b.ends_at }));
  const isOwnEvent = (iv: Interval) =>
    occupied.some(
      (o) => Date.parse(o.start) === Date.parse(iv.start) && Date.parse(o.end) === Date.parse(iv.end),
    );

  return {
    date: dateStr,
    days: span,
    settings: {
      pricePerHour: settings.pricePerHour,
      minHours: settings.minHours,
      maxDaysAhead: settings.maxDaysAhead,
      pendingTtlHours: settings.pendingTtlHours,
      cancelNoticeHours: settings.cancelNoticeHours,
      openHours: settings.openHours,
    },
    occupied,
    blocked: [
      ...blackouts.map((b) => ({ start: b.starts_at, end: b.ends_at })),
      ...busy.filter((iv) => !isOwnEvent(iv)),
    ],
  };
}

/**
 * Crea una reserva desde el sitio público. Todo se recalcula en el servidor:
 * horario de apertura, disponibilidad, precio y código. La BD tiene la última
 * palabra con el `EXCLUDE` anti-doble-reserva.
 */
export async function createPublicBooking(
  backend: BookingsBackend,
  calendar: CalendarPort,
  input: unknown,
  nowMs: number = Date.now(),
): Promise<ServiceResult<{ booking: BookingRow }>> {
  const parsed = bookingFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario.",
    };
  }
  const data = parsed.data;
  const phoneDigits = data.phone.replace(/\D/g, "");

  await expireAndCleanUp(backend, calendar);
  const settings = settingsRowToSiteSettings(await backend.getSettings());

  if (data.hours < settings.minHours) {
    return { ok: false, status: 400, error: `El mínimo es de ${settings.minHours} h.` };
  }
  const today = queretaroDateStr(nowMs);
  const lastDay = queretaroDateStr(nowMs, settings.maxDaysAhead);
  if (data.dateStr < today || data.dateStr > lastDay) {
    return {
      ok: false,
      status: 400,
      error: `Solo se puede reservar de hoy a ${settings.maxDaysAhead} días.`,
    };
  }
  // Regla del negocio: los lunes solo con reserva anticipada por WhatsApp. Antes
  // solo lo revisaba la página; los Ajustes guardados tienen horas de lunes.
  if (isMondayDateStr(data.dateStr)) {
    return {
      ok: false,
      status: 400,
      error: "Los lunes solo abrimos con reserva anticipada. Escríbenos por WhatsApp para apartar.",
    };
  }

  const { from, to } = dayWindow(data.dateStr);
  const [bookings, blackouts, busy, pendingForPhone] = await Promise.all([
    backend.listActiveOverlapping(from, to),
    backend.listBlackoutsOverlapping(from, to),
    calendar.freeBusy(from, to).catch(() => [] as Interval[]),
    backend.countActivePendingForPhone(phoneDigits),
  ]);

  if (pendingForPhone >= MAX_ACTIVE_PENDING_PER_PHONE) {
    return {
      ok: false,
      status: 429,
      error:
        "Ya tienes varias reservas por confirmar con este WhatsApp. Escríbenos para confirmarlas antes de apartar otra.",
    };
  }

  const ownEvents = bookings.map((b) => `${Date.parse(b.starts_at)}-${Date.parse(b.ends_at)}`);
  const slots = getDaySlotsAvailability({
    dateStr: data.dateStr,
    openHours: publicOpenHours(settings.openHours),
    bookings,
    blackouts,
    freeBusyIntervals: busy.filter(
      (iv) => !ownEvents.includes(`${Date.parse(iv.start)}-${Date.parse(iv.end)}`),
    ),
    nowMs,
    pendingTtlHours: settings.pendingTtlHours,
  });

  if (slots.length === 0) {
    return {
      ok: false,
      status: 409,
      error: "Ese día no hay reservas en línea. Escríbenos por WhatsApp para un horario especial.",
    };
  }
  for (let h = data.startHour; h < data.startHour + data.hours; h++) {
    const slot = slots.find((s) => s.hour === h);
    if (!slot?.available) {
      return {
        ok: false,
        status: 409,
        error: "Ese horario ya no está disponible. Elige otro, por favor.",
      };
    }
  }

  const base = {
    band_name: data.bandName.trim(),
    contact_name: data.contactName?.trim() || null,
    phone: phoneDigits,
    starts_at: buildQueretaroIso(data.dateStr, data.startHour),
    ends_at: buildQueretaroIso(data.dateStr, data.startHour + data.hours),
    total: calculateBookingTotal(data.hours, settings.pricePerHour),
    paid: false,
    status: "pending" as const,
    notes: data.notes?.trim() || null,
    admin_notes: null,
    google_event_id: null,
    source: "web" as const,
  };

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await backend.insertBooking({ ...base, code: generateBookingCode() });
    if (res.ok) {
      const booking = normalizeBookingRow(res.booking);
      const sync = await syncAndPersist(backend, calendar, booking);
      return {
        ok: true,
        booking: {
          ...booking,
          google_event_id: sync?.ok ? (sync.googleEventId ?? null) : booking.google_event_id,
        },
      };
    }
    if (res.reason === "overlap") {
      return {
        ok: false,
        status: 409,
        error: "Alguien acaba de apartar ese horario. Elige otro, por favor.",
      };
    }
    if (res.reason !== "duplicate_code") {
      return { ok: false, status: 500, error: "No pudimos guardar tu reserva. Intenta de nuevo." };
    }
  }
  return { ok: false, status: 500, error: "No pudimos generar un código de reserva. Intenta de nuevo." };
}

export function normalizeBookingCode(code: string): string | null {
  const c = code.trim().toUpperCase();
  return /^UL-[0-9A-Z]{4,8}$/.test(c) ? c : null;
}

export async function getPublicBookingByCode(
  backend: BookingsBackend,
  calendar: CalendarPort,
  code: string,
): Promise<BookingRow | null> {
  const normalized = normalizeBookingCode(code);
  if (!normalized) return null;
  await expireAndCleanUp(backend, calendar);
  const row = await backend.findByCode(normalized);
  return row ? toPublicBooking(normalizeBookingRow(row)) : null;
}

/**
 * Cancelación desde la página de estado. Pide los últimos 4 dígitos del
 * WhatsApp con que se reservó: el código solo no basta para cancelar.
 */
export async function cancelPublicBooking(
  backend: BookingsBackend,
  calendar: CalendarPort,
  code: string,
  phoneLast4: unknown,
  nowMs: number = Date.now(),
): Promise<ServiceResult<{ booking: BookingRow }>> {
  const normalized = normalizeBookingCode(code);
  if (!normalized) {
    return { ok: false, status: 404, error: "No encontramos una reserva con ese código." };
  }
  if (typeof phoneLast4 !== "string" || !/^\d{4}$/.test(phoneLast4.trim())) {
    return {
      ok: false,
      status: 400,
      error: "Escribe los últimos 4 dígitos del WhatsApp con el que reservaste.",
    };
  }
  const row = await backend.findByCode(normalized);
  if (!row) {
    return { ok: false, status: 404, error: "No encontramos una reserva con ese código." };
  }
  if (!row.phone.replace(/\D/g, "").endsWith(phoneLast4.trim())) {
    return {
      ok: false,
      status: 403,
      error: "Los dígitos no coinciden con el WhatsApp de la reserva.",
    };
  }
  if (row.status !== "pending" && row.status !== "confirmed") {
    return { ok: false, status: 409, error: "Esta reserva ya no está activa." };
  }

  const settings = settingsRowToSiteSettings(await backend.getSettings());
  const nextStatus = evaluateCancellationStatus(row.starts_at, nowMs, settings.cancelNoticeHours);
  const updated = await backend.updateBooking(row.id, { status: nextStatus }, ["pending", "confirmed"]);
  if (!updated) {
    return { ok: false, status: 409, error: "Esta reserva ya no está activa." };
  }
  await syncAndPersist(backend, calendar, normalizeBookingRow(updated));
  return { ok: true, booking: toPublicBooking(normalizeBookingRow(updated)) };
}
