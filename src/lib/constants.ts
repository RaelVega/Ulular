import { SAMPLE_EVENTS } from "./sample-events";
export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type OpenHoursMap = Record<DayKey, [string, string][]>;

export const BUSINESS_TIMEZONE = "America/Mexico_City";

export const DEFAULT_PRICE_PER_HOUR = 150;
export const DEFAULT_MIN_HOURS = 1;
export const DEFAULT_MAX_DAYS_AHEAD = 60;
export const DEFAULT_PENDING_TTL_HOURS = 24;
export const DEFAULT_CANCEL_NOTICE_HOURS = 24;
export const DEFAULT_TOLERANCE_MINUTES = 15;

export const WHATSAPP_NUMBER =
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "524424067325";

/** "524424067325" → "442 406 7325" (los últimos 10 dígitos, como se marca en México). */
export function formatMxPhone(phone: string): string {
  const ten = phone.replace(/\D/g, "").slice(-10);
  return ten.length === 10 ? `${ten.slice(0, 3)} ${ten.slice(3, 6)} ${ten.slice(6)}` : phone;
}

/** Se calcula del mismo número de los links para que nunca se desfasen. */
export const WHATSAPP_DISPLAY = formatMxPhone(WHATSAPP_NUMBER);

// Transporte de equipo de audio (confirmado por la sala: 442 406 7325).
export const TRANSPORT_WHATSAPP_NUMBER = "524424067325";

export const TRANSPORT_WHATSAPP_DISPLAY = formatMxPhone(TRANSPORT_WHATSAPP_NUMBER);

export const WHATSAPP_CHANNEL_URL =
  process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL ??
  "https://chat.whatsapp.com/LUIiBmdEUHS29vQSUsjmR5";

export interface SocialLinksConfig {
  instagram: string;
  facebook: string;
  youtube: string;
  tiktok: string;
  maps: string;
  /** Enlace directo para dejar reseña en Google Maps (si no hay, se usa `maps`). */
  mapsReview?: string;
  pizzaInstagram: string;
  pizzaFacebook: string;
}

export const SOCIAL_LINKS: SocialLinksConfig = {
  instagram: "https://www.instagram.com/ulularsala/",
  facebook: "https://www.facebook.com/ulularsaladeensayo/",
  youtube: "https://www.youtube.com/@ulularsala",
  tiktok: "https://www.tiktok.com/@ulularsala",
  maps: "https://share.google/cNvsrMu7Aymr1UVTx",
  pizzaInstagram: "https://www.instagram.com/ulularnapulepizza",
  pizzaFacebook: "https://www.facebook.com/share/19iX74tHFa/",
};

export const ADDRESS = {
  street: "C. Primavera 32B",
  neighborhood: "Centro, 76165",
  city: "Santiago de Querétaro, Qro.",
  reference: "Zona Centro · Querétaro",
  mapsEmbedQuery:
    "C. Primavera 32B, Centro, 76165 Santiago de Queretaro, Qro., Mexico",
} as const;

export const DEFAULT_OPEN_HOURS: OpenHoursMap = {
  mon: [], // Lunes: solo con reserva anticipada (vía WhatsApp)
  tue: [["17:00", "23:00"]],
  wed: [["17:00", "23:00"]],
  thu: [["17:00", "23:00"]],
  fri: [["17:00", "23:00"]],
  sat: [["11:00", "23:00"]],
  sun: [["11:00", "20:00"]],
};

export interface ScheduleDisplayRow {
  key: DayKey;
  shortLabel: string;
  fullLabel: string;
  hoursLabel: string;
  eqPercent: number;
  byAppointmentOnly?: boolean;
}

export const SCHEDULE_DISPLAY: ScheduleDisplayRow[] = [
  {
    key: "mon",
    shortLabel: "LUN",
    fullLabel: "Lunes",
    hoursLabel: "Solo con reserva anticipada",
    eqPercent: 18,
    byAppointmentOnly: true,
  },
  {
    key: "tue",
    shortLabel: "MAR",
    fullLabel: "Martes",
    hoursLabel: "17:00 — 23:00",
    eqPercent: 50,
  },
  {
    key: "wed",
    shortLabel: "MIÉ",
    fullLabel: "Miércoles",
    hoursLabel: "17:00 — 23:00",
    eqPercent: 50,
  },
  {
    key: "thu",
    shortLabel: "JUE",
    fullLabel: "Jueves",
    hoursLabel: "17:00 — 23:00",
    eqPercent: 50,
  },
  {
    key: "fri",
    shortLabel: "VIE",
    fullLabel: "Viernes",
    hoursLabel: "17:00 — 23:00",
    eqPercent: 50,
  },
  {
    key: "sat",
    shortLabel: "SÁB",
    fullLabel: "Sábado",
    hoursLabel: "11:00 — 23:00",
    eqPercent: 100,
  },
  {
    key: "sun",
    shortLabel: "DOM",
    fullLabel: "Domingo",
    hoursLabel: "11:00 — 20:00",
    eqPercent: 75,
  },
];

// Geometría exacta de los 12 anillos tangentes en la base (viewBox 0 0 120 120)
export const LOGO_RING_RADII = [
  56, 51.36, 46.73, 42.09, 37.45, 32.82, 28.18, 23.55, 18.91, 14.27, 9.64, 5,
] as const;

export const BOOKING_RULES = [
  "El pago se hace antes de entrar al ensayo (efectivo o transferencia).",
  "Las horas apartadas se pagan completas, aunque se usen menos.",
  "Se dan 15 minutos de tolerancia; las horas reservadas no se recorren.",
  "Si no puedes venir, cancela con al menos 24 h de anticipación.",
] as const;

export interface UlularEvent {
  id: string;
  title: string;
  /** Fecha ISO YYYY-MM-DD en horario de Querétaro */
  date: string;
  /** Hora en formato 24h HH:mm */
  time: string;
  venue: string;
  tag: string;
  flyerUrl?: string;
  description?: string;
}

export const EVENT_TAGS = [
  "Tocada",
  "Open Mic",
  "Live Session",
  "Aniversario",
  "Noche de Museos",
  "Jam / Especial",
] as const;

/** Cartelera por defecto (modo demo): eventos reales de ejemplo, ver `sample-events.ts`. */
export const DEFAULT_EVENTS: UlularEvent[] = SAMPLE_EVENTS;
