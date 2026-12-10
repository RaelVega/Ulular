import { extractDateAndHoursFromBooking, formatBookingDateHuman } from "./bookings-engine";
import type { BookingRow } from "./supabase/types";

/** Contenido de un aviso push (lo muestra public/sw.js). */
export interface PushPayload {
  title: string;
  body: string;
  /** Página del panel que se abre al tocar el aviso. */
  url: string;
  /** Avisos con el mismo tag se reemplazan en vez de amontonarse. */
  tag?: string;
}

function when(b: Pick<BookingRow, "starts_at" | "ends_at">): string {
  const info = extractDateAndHoursFromBooking(b);
  return `${formatBookingDateHuman(info.dateStr)} · ${info.startLabel}–${info.endLabel}`;
}

/** Aviso de reserva nueva desde el sitio (queda por confirmar). */
export function newBookingPush(b: Pick<BookingRow, "code" | "band_name" | "starts_at" | "ends_at" | "total">): PushPayload {
  return {
    title: "Nueva reserva por confirmar",
    body: `${b.band_name} · ${when(b)} · $${Number(b.total)} MXN`,
    url: "/admin",
    tag: `reserva-${b.code}`,
  };
}

/** Aviso de cancelación hecha por la banda desde su página de estado. */
export function cancelledBookingPush(
  b: Pick<BookingRow, "code" | "band_name" | "starts_at" | "ends_at" | "status">,
): PushPayload {
  const late = b.status === "late_cancel";
  return {
    title: late ? "Cancelación tardía (se cobra)" : "Reserva cancelada",
    body: `${b.band_name} · ${when(b)} · el horario quedó libre`,
    url: "/admin/reservas",
    tag: `reserva-${b.code}`,
  };
}
