import {
  DEFAULT_CANCEL_NOTICE_HOURS,
  DEFAULT_MIN_HOURS,
  DEFAULT_PENDING_TTL_HOURS,
  DEFAULT_PRICE_PER_HOUR,
  WHATSAPP_NUMBER,
  type OpenHoursMap,
} from "./constants";
import {
  buildQueretaroIso,
  calculateBookingTotal,
  evaluateCancellationStatus,
  expireStalePendingBookings,
  generateBookingCode,
  pad2,
} from "./bookings-engine";
import type {
  BlackoutDateRow,
  BookingRow,
  BookingStatus,
  StaffRole,
} from "./supabase/types";
import { isSupabaseConfigured } from "./supabase/config";

const BOOKINGS_STORAGE_KEY = "ulular_bookings_v1";
const BLACKOUTS_STORAGE_KEY = "ulular_blackouts_v1";
const SETTINGS_STORAGE_KEY = "ulular_settings_v1";
const STAFF_STORAGE_KEY = "ulular_staff_v1";
const ADMIN_SESSION_STORAGE_KEY = "ulular_admin_session_v1";

export interface OperationalSettings {
  pricePerHour: number;
  minHours: number;
  pendingTtlHours: number;
  cancelNoticeHours: number;
  whatsappNumber: string;
  googleCalendarId: string;
  adminAccessPin: string;
  /** Horario de apertura por día (vacío = solo con reserva anticipada). */
  openHours?: OpenHoursMap;
  /** Hasta cuántos días adelante se puede reservar en línea. */
  maxDaysAhead?: number;
}

export const DEFAULT_OPERATIONAL_SETTINGS: OperationalSettings = {
  pricePerHour: DEFAULT_PRICE_PER_HOUR,
  minHours: DEFAULT_MIN_HOURS,
  pendingTtlHours: DEFAULT_PENDING_TTL_HOURS,
  cancelNoticeHours: DEFAULT_CANCEL_NOTICE_HOURS,
  whatsappNumber: WHATSAPP_NUMBER,
  // Lo define GOOGLE_CALENDAR_ID en el servidor; aquí solo se muestra.
  googleCalendarId: "",
  adminAccessPin: "",
};

/**
 * PIN del modo demo (sin Supabase). No protege nada real: en modo demo todo
 * vive en el navegador. Con Supabase el panel solo acepta Google + allowlist.
 */
export const DEMO_ADMIN_PIN = "demo";

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
}

/** Cuentas ficticias del modo demo. Nunca pongas correos reales aquí. */
export const DEFAULT_STAFF_LIST: StaffMember[] = [
  {
    id: "staff-dev-1",
    email: "desarrollo@ulular.demo",
    name: "Desarrollo (demo)",
    role: "developer",
  },
  {
    id: "staff-superadmin-1",
    email: "administracion@ulular.demo",
    name: "Administración (demo)",
    role: "superadmin",
  },
  {
    id: "staff-admin-1",
    email: "cabina@ulular.demo",
    name: "Staff cabina (demo)",
    role: "admin",
  },
];

function getRelativeQueretaroDateStr(daysFromToday: number): string {
  const nowMs = Date.now();
  const qroOffsetMs = -6 * 60 * 60 * 1000;
  const target = new Date(
    nowMs + qroOffsetMs + daysFromToday * 24 * 3600 * 1000,
  );
  if (target.getUTCDay() === 1) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  const y = target.getUTCFullYear();
  const m = pad2(target.getUTCMonth() + 1);
  const d = pad2(target.getUTCDate());
  return `${y}-${m}-${d}`;
}

export function getSeedBookings(): BookingRow[] {
  // Dos días distintos (el lunes se salta, así que «mañana» y «pasado» pueden
  // caer el mismo martes) y de 18 a 20, que cabe en el horario de cualquier día.
  const tomorrow = getRelativeQueretaroDateStr(1);
  let twoDays = getRelativeQueretaroDateStr(2);
  if (twoDays === tomorrow) twoDays = getRelativeQueretaroDateStr(3);
  const nowIso = new Date().toISOString();

  return [
    {
      id: "seed-booking-1",
      code: "UL-7K2Q",
      band_name: "Los Ecos del Centro",
      contact_name: "Mateo Rivera",
      phone: "4420000001",
      starts_at: buildQueretaroIso(tomorrow, 18),
      ends_at: buildQueretaroIso(tomorrow, 20),
      hours: 2,
      total: 300,
      paid: false,
      status: "pending",
      notes: "Rentaremos un bajo extra si está disponible.",
      admin_notes: null,
      google_event_id: "gcal-sim-ul-7k2q",
      source: "web",
      created_at: nowIso,
    },
    {
      id: "seed-booking-2",
      code: "UL-9M4P",
      band_name: "Ruido Queretano",
      contact_name: "Valeria Soto",
      phone: "4420000002",
      starts_at: buildQueretaroIso(twoDays, 18),
      ends_at: buildQueretaroIso(twoDays, 20),
      hours: 2,
      total: 300,
      paid: true,
      status: "confirmed",
      notes: null,
      admin_notes: "Anticipo confirmado por transferencia.",
      google_event_id: "gcal-sim-ul-9m4p",
      source: "web",
      created_at: nowIso,
    },
  ];
}

export function loadStoredBookings(): BookingRow[] {
  if (typeof window === "undefined") return getSeedBookings();
  try {
    const raw = window.localStorage.getItem(BOOKINGS_STORAGE_KEY);
    const initial: BookingRow[] = raw
      ? (JSON.parse(raw) as BookingRow[])
      : getSeedBookings();
    const list = Array.isArray(initial) ? initial : getSeedBookings();
    const { bookings: fresh, changed } = expireStalePendingBookings(
      list,
      Date.now(),
      loadOperationalSettings().pendingTtlHours,
    );
    if (!raw || changed) {
      window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(fresh));
    }
    return fresh;
  } catch {
    return getSeedBookings();
  }
}

export function saveStoredBookings(bookings: BookingRow[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
  window.dispatchEvent(new Event("ulular-bookings-updated"));
}

export function findBookingByCode(code: string): BookingRow | null {
  const normalized = code.trim().toUpperCase();
  const all = loadStoredBookings();
  return all.find((b) => b.code.toUpperCase() === normalized) ?? null;
}

export function createNewBooking(params: {
  bandName: string;
  contactName?: string;
  phone: string;
  dateStr: string;
  startHour: number;
  hours: number;
  notes?: string;
  adminNotes?: string;
  source?: "web" | "admin";
  status?: BookingStatus;
  paid?: boolean;
  pricePerHour?: number;
}): { ok: true; booking: BookingRow } | { ok: false; error: string } {
  const existing = loadStoredBookings();
  const settings = loadOperationalSettings();
  const startsAtIso = buildQueretaroIso(params.dateStr, params.startHour);
  const endsAtIso = buildQueretaroIso(
    params.dateStr,
    params.startHour + params.hours,
  );
  const startMs = Date.parse(startsAtIso);
  const endMs = Date.parse(endsAtIso);

  // Sin esta validación, un horario inválido producía NaN y la comparación de
  // traslape (`bStart < endMs`) daba siempre false: se guardaba una reserva rota.
  if (
    !Number.isInteger(params.startHour) ||
    !Number.isInteger(params.hours) ||
    params.hours < 1 ||
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    endMs <= startMs
  ) {
    return { ok: false, error: "La fecha u horario de la reserva no es válido." };
  }

  const conflict = existing.find((b) => {
    if (b.status !== "pending" && b.status !== "confirmed") return false;
    const bStart = Date.parse(b.starts_at);
    const bEnd = Date.parse(b.ends_at);
    return bStart < endMs && bEnd > startMs;
  });

  if (conflict) {
    return {
      ok: false,
      error: `Ese horario se cruza con la reserva activa ${conflict.code} (${conflict.band_name}).`,
    };
  }

  let code = generateBookingCode();
  while (existing.some((b) => b.code === code)) {
    code = generateBookingCode();
  }

  const total = calculateBookingTotal(
    params.hours,
    params.pricePerHour ?? settings.pricePerHour ?? DEFAULT_PRICE_PER_HOUR,
  );

  const newBooking: BookingRow = {
    id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    code,
    band_name: params.bandName.trim(),
    contact_name: params.contactName?.trim() || null,
    phone: params.phone.trim(),
    starts_at: startsAtIso,
    ends_at: endsAtIso,
    hours: params.hours,
    total,
    paid: params.paid ?? false,
    status: params.status ?? "pending",
    notes: params.notes?.trim() || null,
    admin_notes: params.adminNotes?.trim() || null,
    google_event_id: null,
    source: params.source ?? "web",
    created_at: new Date().toISOString(),
  };

  const next = [newBooking, ...existing];
  saveStoredBookings(next);
  void triggerCalendarSyncForBooking(newBooking);
  return { ok: true, booking: newBooking };
}

export async function triggerCalendarSyncForBooking(
  booking: BookingRow,
): Promise<{
  ok: boolean;
  mode?: "live" | "simulated";
  googleEventId?: string | null;
  summary?: string;
}> {
  if (typeof window === "undefined") return { ok: false };
  try {
    const res = await fetch("/api/calendar/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // El calendario destino lo decide el servidor (GOOGLE_CALENDAR_ID).
      body: JSON.stringify({ booking }),
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      ok: boolean;
      mode?: "live" | "simulated";
      googleEventId?: string | null;
      summary?: string;
    };
    if (data.ok) {
      const all = loadStoredBookings();
      const idx = all.findIndex((b) => b.id === booking.id);
      if (idx !== -1 && all[idx]!.google_event_id !== (data.googleEventId ?? null)) {
        const updated = [...all];
        updated[idx] = {
          ...updated[idx]!,
          google_event_id: data.googleEventId ?? null,
        };
        saveStoredBookings(updated);
      }
    }
    return data;
  } catch {
    return { ok: false };
  }
}

export function cancelBookingByCode(
  code: string,
  nowMs: number = Date.now(),
): { ok: true; booking: BookingRow } | { ok: false; error: string } {
  const normalized = code.trim().toUpperCase();
  const all = loadStoredBookings();
  const idx = all.findIndex((b) => b.code.toUpperCase() === normalized);
  if (idx === -1) {
    return { ok: false, error: "No encontramos una reserva con ese código." };
  }

  const target = all[idx]!;
  if (target.status !== "pending" && target.status !== "confirmed") {
    return {
      ok: false,
      error: "Esta reserva ya no está activa.",
    };
  }

  const nextStatus = evaluateCancellationStatus(
    target.starts_at,
    nowMs,
    loadOperationalSettings().cancelNoticeHours,
  );
  const updated: BookingRow = {
    ...target,
    status: nextStatus,
  };

  const next = [...all];
  next[idx] = updated;
  saveStoredBookings(next);
  void triggerCalendarSyncForBooking(updated);
  return { ok: true, booking: updated };
}

export function updateBookingAdmin(
  id: string,
  patch: Partial<
    Pick<
      BookingRow,
      "status" | "paid" | "admin_notes" | "band_name" | "phone" | "contact_name"
    >
  >,
): BookingRow | null {
  const all = loadStoredBookings();
  const idx = all.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  const updated: BookingRow = { ...all[idx]!, ...patch };
  const next = [...all];
  next[idx] = updated;
  saveStoredBookings(next);
  void triggerCalendarSyncForBooking(updated);
  return updated;
}

export function deleteBookingById(id: string): void {
  const all = loadStoredBookings();
  saveStoredBookings(all.filter((b) => b.id !== id));
}

export function computeAdminBookingStats(bookings: BookingRow[]): {
  pendingCount: number;
  confirmedCount: number;
  confirmedHours: number;
  confirmedRevenue: number;
  paidRevenue: number;
} {
  let pendingCount = 0;
  let confirmedCount = 0;
  let confirmedHours = 0;
  let confirmedRevenue = 0;
  let paidRevenue = 0;

  for (const b of bookings) {
    if (b.status === "pending") {
      pendingCount++;
    }
    if (b.status === "confirmed" || b.status === "completed") {
      confirmedCount++;
      confirmedHours += b.hours;
      confirmedRevenue += b.total;
    }
    if (b.paid && b.status !== "cancelled" && b.status !== "expired") {
      paidRevenue += b.total;
    }
  }

  return {
    pendingCount,
    confirmedCount,
    confirmedHours,
    confirmedRevenue,
    paidRevenue,
  };
}

export function loadStoredBlackouts(): BlackoutDateRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BLACKOUTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BlackoutDateRow[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredBlackouts(blackouts: BlackoutDateRow[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BLACKOUTS_STORAGE_KEY, JSON.stringify(blackouts));
  window.dispatchEvent(new Event("ulular-bookings-updated"));
}

export function addBlackoutRange(params: {
  dateStr: string;
  startHour: number;
  endHour: number;
  reason: string;
}): BlackoutDateRow {
  const current = loadStoredBlackouts();
  const row: BlackoutDateRow = {
    id: Date.now(),
    starts_at: buildQueretaroIso(params.dateStr, params.startHour),
    ends_at: buildQueretaroIso(params.dateStr, params.endHour),
    reason: params.reason.trim() || "Bloqueo operativo",
    created_at: new Date().toISOString(),
  };
  saveStoredBlackouts([row, ...current]);
  return row;
}

export function removeBlackoutRange(id: number): void {
  const current = loadStoredBlackouts();
  saveStoredBlackouts(current.filter((b) => b.id !== id));
}

export function loadOperationalSettings(): OperationalSettings {
  if (typeof window === "undefined") return DEFAULT_OPERATIONAL_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_OPERATIONAL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<OperationalSettings>;
    const settings = { ...DEFAULT_OPERATIONAL_SETTINGS, ...parsed };
    // Limpia el número de pruebas que pudo quedar guardado en este navegador.
    if (settings.whatsappNumber.replace(/\D/g, "").endsWith("4425628121")) {
      settings.whatsappNumber = WHATSAPP_NUMBER;
      saveOperationalSettings(settings);
    }
    return settings;
  } catch {
    return DEFAULT_OPERATIONAL_SETTINGS;
  }
}

export function saveOperationalSettings(settings: OperationalSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event("ulular-settings-updated"));
}

export function loadStoredStaffList(): StaffMember[] {
  if (typeof window === "undefined") return DEFAULT_STAFF_LIST;
  try {
    const raw = window.localStorage.getItem(STAFF_STORAGE_KEY);
    let list: StaffMember[] = DEFAULT_STAFF_LIST;
    if (raw) {
      const parsed = JSON.parse(raw) as (
        | StaffMember
        | { id: string; email: string; name: string; role: string }
      )[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Normalizar roles antiguos si existían en localStorage
        list = parsed.map((item) => {
          let role: StaffRole = "admin";
          if (item.role === "developer") role = "developer";
          else if (item.role === "superadmin" || item.role === "owner")
            role = "superadmin";
          else role = "admin";

          return {
            id: item.id,
            email: item.email,
            name: item.name,
            role,
          };
        });
      }
    }

    return list;
  } catch {
    return DEFAULT_STAFF_LIST;
  }
}

export function canManageStaff(role?: StaffRole): boolean {
  return role === "developer" || role === "superadmin";
}

export function canEditSettings(role?: StaffRole): boolean {
  return role === "developer" || role === "superadmin";
}

export function canViewPin(role?: StaffRole): boolean {
  return role === "developer" || role === "superadmin";
}

export function canManageReviews(role?: StaffRole): boolean {
  return role === "developer" || role === "superadmin";
}

export function saveStoredStaffList(list: StaffMember[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("ulular-staff-updated"));
}

export interface AdminSession {
  email: string;
  name: string;
  role: StaffRole;
  loggedInAt: string;
}

export function loadAdminSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    const staff = loadStoredStaffList();
    const matched = staff.find(
      (s) => s.email.toLowerCase() === parsed.email?.toLowerCase(),
    );
    if (!matched) return null;
    return {
      email: matched.email,
      name: matched.name,
      role: matched.role,
      loggedInAt: parsed.loggedInAt,
    };
  } catch {
    return null;
  }
}

export function authenticateAdminByEmail(
  emailInput: string,
): { ok: true; session: AdminSession } | { ok: false; error: string } {
  if (isSupabaseConfigured()) {
    return { ok: false, error: "El acceso al panel es solo con Google." };
  }
  const email = emailInput.trim().toLowerCase();
  const staff = loadStoredStaffList();
  const matched = staff.find((s) => s.email.toLowerCase() === email);
  if (!matched) {
    return {
      ok: false,
      error: `La cuenta ${email} no está registrada en la lista de personal autorizado.`,
    };
  }

  const session: AdminSession = {
    email: matched.email,
    name: matched.name,
    role: matched.role,
    loggedInAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(
      ADMIN_SESSION_STORAGE_KEY,
      JSON.stringify(session),
    );
    window.dispatchEvent(new Event("ulular-auth-updated"));
  }
  return { ok: true, session };
}

export function authenticateAdmin(
  emailInput: string,
  pinInput: string,
): { ok: true; session: AdminSession } | { ok: false; error: string } {
  if (isSupabaseConfigured()) {
    return { ok: false, error: "El acceso al panel es solo con Google." };
  }
  const email = emailInput.trim().toLowerCase();
  const pin = pinInput.trim();
  const staff = loadStoredStaffList();
  const settings = loadOperationalSettings();
  const expectedPin = settings.adminAccessPin || DEMO_ADMIN_PIN;

  const matched = staff.find((s) => s.email.toLowerCase() === email);
  if (!matched) {
    return {
      ok: false,
      error:
        "Este correo no está en la lista blanca de personal autorizado (staff_users).",
    };
  }
  if (pin !== expectedPin) {
    return {
      ok: false,
      error: "Clave / PIN de cabina incorrecto.",
    };
  }

  const session: AdminSession = {
    email: matched.email,
    name: matched.name,
    role: matched.role,
    loggedInAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(
      ADMIN_SESSION_STORAGE_KEY,
      JSON.stringify(session),
    );
    window.dispatchEvent(new Event("ulular-auth-updated"));
  }
  return { ok: true, session };
}

export function logoutAdminSession(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
  window.dispatchEvent(new Event("ulular-auth-updated"));
}

