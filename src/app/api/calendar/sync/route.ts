import { NextResponse } from "next/server";
import { bookingRowSchema } from "@/lib/bookings-engine";
import { syncBookingToGoogleCalendar } from "@/lib/google-calendar";
import { syncAndPersist } from "@/lib/server/booking-service";
import {
  getRequestStaffRole,
  getServerBackend,
  internalErrorResponse,
} from "@/lib/server/api-helpers";
import { googleCalendarPort } from "@/lib/server/supabase-backend";

/**
 * Sincroniza una reserva con Google Calendar.
 *
 * - Con Supabase: recibe `{ bookingId }`, exige sesión de staff y lee la
 *   reserva de la BD (el cliente ya no puede inventar reservas ni eventos).
 * - Modo demo (sin Supabase): recibe `{ booking }` completo validado con Zod,
 *   porque la reserva solo existe en el `localStorage` del navegador.
 *
 * El calendario destino sale SIEMPRE de `GOOGLE_CALENDAR_ID` (servidor).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const backend = getServerBackend();
  if (backend) {
    const role = await getRequestStaffRole();
    if (!role) {
      return NextResponse.json(
        { ok: false, error: "Necesitas iniciar sesión como staff." },
        { status: 401 },
      );
    }
    const bookingId = (body as { bookingId?: unknown } | null)?.bookingId;
    if (typeof bookingId !== "string" || !/^[0-9a-f-]{36}$/i.test(bookingId)) {
      return NextResponse.json(
        { ok: false, error: "bookingId inválido." },
        { status: 400 },
      );
    }
    try {
      const booking = await backend.findById(bookingId);
      if (!booking) {
        return NextResponse.json(
          { ok: false, error: "Reserva no encontrada." },
          { status: 404 },
        );
      }
      const result = await syncAndPersist(backend, googleCalendarPort, booking);
      if (!result) {
        return NextResponse.json(
          { ok: false, error: "Error al sincronizar el calendario." },
          { status: 502 },
        );
      }
      return NextResponse.json(result, { status: result.ok ? 200 : 502 });
    } catch (err) {
      return internalErrorResponse(err);
    }
  }

  // Modo demo solo en desarrollo: en producción sin Supabase nadie
  // debería poder crear eventos en el calendario sin sesión.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { ok: false, error: "Sincronización no disponible." },
      { status: 503 },
    );
  }

  const parsed = bookingRowSchema.safeParse(
    (body as { booking?: unknown } | null)?.booking,
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Datos de reserva inválidos.",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  try {
    const result = await syncBookingToGoogleCalendar(parsed.data);
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Error interno al sincronizar el calendario." },
      { status: 500 },
    );
  }
}
