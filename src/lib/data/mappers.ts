import {
  DEFAULT_MAX_DAYS_AHEAD,
  DEFAULT_OPEN_HOURS,
  SOCIAL_LINKS,
  type OpenHoursMap,
  type SocialLinksConfig,
  type UlularEvent,
} from "../constants";
import { pad2 } from "../bookings-engine";
import {
  DEFAULT_OPERATIONAL_SETTINGS,
  type OperationalSettings,
} from "../bookings-store";
import type { BookingRow, EventRow, SettingsRow } from "../supabase/types";

/** Ajustes que necesita el sitio público y el panel (sin el PIN demo). */
export interface SiteSettings extends OperationalSettings {
  maxDaysAhead: number;
  openHours: OpenHoursMap;
  socialLinks: SocialLinksConfig;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  ...DEFAULT_OPERATIONAL_SETTINGS,
  maxDaysAhead: DEFAULT_MAX_DAYS_AHEAD,
  openHours: DEFAULT_OPEN_HOURS,
  socialLinks: SOCIAL_LINKS,
};

function toPositiveNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function settingsRowToSiteSettings(
  row: Partial<SettingsRow> | null | undefined,
): SiteSettings {
  const d = DEFAULT_SITE_SETTINGS;
  if (!row) return d;
  const social =
    row.social_links && typeof row.social_links === "object"
      ? (row.social_links as Partial<SocialLinksConfig>)
      : {};
  // Un valor vacío en la BD no debe borrar el link por defecto.
  const cleanSocial = Object.fromEntries(
    Object.entries(social).filter(
      ([, v]) => typeof v === "string" && v.trim() !== "",
    ),
  ) as Partial<SocialLinksConfig>;

  return {
    ...d,
    pricePerHour: toPositiveNumber(row.price_per_hour, d.pricePerHour),
    minHours: toPositiveNumber(row.min_hours, d.minHours),
    maxDaysAhead: toPositiveNumber(row.max_days_ahead, d.maxDaysAhead),
    pendingTtlHours: toPositiveNumber(row.pending_ttl_hours, d.pendingTtlHours),
    cancelNoticeHours: toPositiveNumber(
      row.cancel_notice_hours,
      d.cancelNoticeHours,
    ),
    whatsappNumber: row.whatsapp_number?.trim() || d.whatsappNumber,
    googleCalendarId: row.google_calendar_id?.trim() || "",
    adminAccessPin: "",
    openHours:
      row.open_hours && typeof row.open_hours === "object"
        ? { ...d.openHours, ...row.open_hours }
        : d.openHours,
    socialLinks: { ...d.socialLinks, ...cleanSocial },
  };
}

/** Columnas de `settings` que edita el panel (solo superadmin por RLS). */
export function operationalToSettingsPatch(
  s: OperationalSettings,
  socialLinks?: SocialLinksConfig,
): Partial<SettingsRow> {
  const patch: Partial<SettingsRow> = {
    price_per_hour: s.pricePerHour,
    min_hours: s.minHours,
    pending_ttl_hours: s.pendingTtlHours,
    cancel_notice_hours: s.cancelNoticeHours,
    whatsapp_number: s.whatsappNumber.replace(/\D/g, ""),
    // google_calendar_id ya no se edita en el panel: lo define GOOGLE_CALENDAR_ID.
    updated_at: new Date().toISOString(),
  };
  if (s.openHours) patch.open_hours = s.openHours;
  if (s.maxDaysAhead) patch.max_days_ahead = s.maxDaysAhead;
  if (socialLinks) patch.social_links = socialLinks;
  return patch;
}

/** Fecha y hora (Querétaro, UTC−6) de un ISO. */
export function isoToQueretaroParts(iso: string): { date: string; time: string } {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return { date: "", time: "" };
  const d = new Date(ms - 6 * 3600 * 1000);
  return {
    date: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
    time: `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`,
  };
}

export function eventRowToUlularEvent(row: EventRow): UlularEvent {
  const parts = isoToQueretaroParts(row.starts_at);
  const time = /^\d{2}:\d{2}$/.test(row.time_label) ? row.time_label : parts.time;
  return {
    id: row.id,
    title: row.title,
    date: parts.date,
    time,
    venue: row.venue,
    tag: row.tag,
    flyerUrl: row.flyer_url ?? undefined,
    description: row.description ?? undefined,
  };
}

export function ulularEventToEventRow(
  ev: Omit<UlularEvent, "id">,
): Pick<
  EventRow,
  "title" | "starts_at" | "time_label" | "venue" | "tag" | "flyer_url" | "description"
> {
  const time = /^\d{2}:\d{2}$/.test(ev.time) ? ev.time : "20:00";
  return {
    title: ev.title.trim(),
    starts_at: `${ev.date}T${time}:00-06:00`,
    time_label: time,
    venue: ev.venue.trim(),
    tag: ev.tag,
    flyer_url: ev.flyerUrl?.trim() || null,
    description: ev.description?.trim() || null,
  };
}

/**
 * Lo que ve cualquier persona con el código: sin teléfono, contacto ni notas.
 */
export function toPublicBooking(row: BookingRow): BookingRow {
  return {
    ...row,
    id: "",
    contact_name: null,
    phone: "",
    notes: null,
    admin_notes: null,
    google_event_id: null,
    total: Number(row.total),
    hours: Number(row.hours),
  };
}

/** Normaliza números de la BD (`numeric` puede llegar como string). */
export function normalizeBookingRow(row: BookingRow): BookingRow {
  return { ...row, total: Number(row.total), hours: Number(row.hours) };
}
