/**
 * Datos del sitio público (navegador). Misma interfaz en los dos modos:
 * - Supabase: reservas vía `/api/bookings/*` (service role en el servidor);
 *   ajustes y eventos se leen con la anon key (RLS: lectura pública).
 * - Demo: `localStorage` del navegador (ver `bookings-store.ts`).
 */
import { DEFAULT_EVENTS, type UlularEvent } from "../constants";
import {
  cancelBookingByCode,
  createNewBooking,
  findBookingByCode,
  loadOperationalSettings,
  loadStoredBlackouts,
  loadStoredBookings,
} from "../bookings-store";
import { loadStoredEvents, loadStoredSocialLinks } from "../events-store";
import { createSupabaseBrowserClient } from "../supabase/client";
import { isSupabaseConfigured } from "../supabase/config";
import { PUBLIC_SETTINGS_COLUMNS } from "./public-columns";
import type { BookingRow, EventRow, SettingsRow } from "../supabase/types";
import {
  DEFAULT_SITE_SETTINGS,
  eventRowToUlularEvent,
  settingsRowToSiteSettings,
  type SiteSettings,
} from "./mappers";

export type DataResult<T> = ({ ok: true } & T) | { ok: false; error: string };

export interface Interval {
  start: string;
  end: string;
}

export interface DayAvailabilityData {
  occupied: Interval[];
  blocked: Interval[];
  settings?: Partial<SiteSettings>;
}

const NETWORK_ERROR = "No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.";

async function readJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}


export async function fetchSiteSettings(): Promise<SiteSettings> {
  if (!isSupabaseConfigured()) {
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...loadOperationalSettings(),
      socialLinks: loadStoredSocialLinks(),
    };
  }
  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("settings")
      .select(PUBLIC_SETTINGS_COLUMNS)
      .eq("id", 1)
      .maybeSingle();
    if (error) throw error;
    return settingsRowToSiteSettings(data as Partial<SettingsRow> | null);
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function fetchPublicEvents(): Promise<UlularEvent[]> {
  if (!isSupabaseConfigured()) return loadStoredEvents();
  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .order("starts_at", { ascending: false });
    if (error) throw error;
    return ((data ?? []) as EventRow[]).map(eventRowToUlularEvent);
  } catch {
    return DEFAULT_EVENTS;
  }
}

async function fetchGoogleBusy(dateStr: string, days: number): Promise<Interval[]> {
  try {
    const res = await fetch(
      `/api/calendar/freebusy?date=${encodeURIComponent(dateStr)}&days=${days}`,
    );
    const data = await readJson<{ busy?: Interval[] }>(res);
    return Array.isArray(data?.busy) ? data.busy : [];
  } catch {
    return [];
  }
}

/**
 * Ocupación pública de `days` días a partir de `dateStr` (sin datos de las
 * bandas). La vista semanal pide 7 días; el paso de hora, solo 1.
 */
export async function fetchDayAvailability(
  dateStr: string,
  days = 1,
): Promise<DataResult<DayAvailabilityData>> {
  if (!isSupabaseConfigured()) {
    const occupied = loadStoredBookings()
      .filter((b) => b.status === "pending" || b.status === "confirmed")
      .map((b) => ({ start: b.starts_at, end: b.ends_at }));
    const blackouts = loadStoredBlackouts().map((b) => ({
      start: b.starts_at,
      end: b.ends_at,
    }));
    return {
      ok: true,
      occupied,
      blocked: [...blackouts, ...(await fetchGoogleBusy(dateStr, days))],
    };
  }
  try {
    const res = await fetch(
      `/api/bookings/availability?date=${encodeURIComponent(dateStr)}&days=${days}`,
      { cache: "no-store" },
    );
    const data = await readJson<{
      ok: boolean;
      error?: string;
      occupied?: Interval[];
      blocked?: Interval[];
      settings?: Partial<SiteSettings>;
    }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error ?? NETWORK_ERROR };
    }
    return {
      ok: true,
      occupied: data.occupied ?? [],
      blocked: data.blocked ?? [],
      settings: data.settings,
    };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

export interface PublicBookingInput {
  bandName: string;
  contactName?: string;
  phone: string;
  dateStr: string;
  startHour: number;
  hours: number;
  notes?: string;
  acceptRules: true;
  /** Token de Cloudflare Turnstile (si está activado). */
  turnstileToken?: string | null;
}

export async function submitPublicBooking(
  input: PublicBookingInput,
  demoPricePerHour?: number,
): Promise<DataResult<{ booking: BookingRow }>> {
  if (!isSupabaseConfigured()) {
    return createNewBooking({ ...input, source: "web", pricePerHour: demoPricePerHour });
  }
  try {
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await readJson<{ ok: boolean; booking?: BookingRow; error?: string }>(res);
    if (!res.ok || !data?.ok || !data.booking) {
      return { ok: false, error: data?.error ?? NETWORK_ERROR };
    }
    return { ok: true, booking: data.booking };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

/** `null` = no existe; lanza solo si no hay conexión. */
export async function fetchBookingByCode(code: string): Promise<BookingRow | null> {
  if (!isSupabaseConfigured()) return findBookingByCode(code);
  const res = await fetch(`/api/bookings/${encodeURIComponent(code)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  const data = await readJson<{ ok: boolean; booking?: BookingRow }>(res);
  if (!res.ok || !data?.ok || !data.booking) throw new Error(NETWORK_ERROR);
  return data.booking;
}

export async function cancelPublicBooking(
  code: string,
  phoneLast4: string,
): Promise<DataResult<{ booking: BookingRow }>> {
  const last4 = phoneLast4.trim();
  if (!/^\d{4}$/.test(last4)) {
    return { ok: false, error: "Escribe los últimos 4 dígitos del WhatsApp con el que reservaste." };
  }
  if (!isSupabaseConfigured()) {
    const current = findBookingByCode(code);
    if (current && !current.phone.replace(/\D/g, "").endsWith(last4)) {
      return { ok: false, error: "Los dígitos no coinciden con el WhatsApp de la reserva." };
    }
    return cancelBookingByCode(code);
  }
  try {
    const res = await fetch(`/api/bookings/${encodeURIComponent(code)}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneLast4: last4 }),
    });
    const data = await readJson<{ ok: boolean; booking?: BookingRow; error?: string }>(res);
    if (!res.ok || !data?.ok || !data.booking) {
      return { ok: false, error: data?.error ?? NETWORK_ERROR };
    }
    return { ok: true, booking: data.booking };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}
