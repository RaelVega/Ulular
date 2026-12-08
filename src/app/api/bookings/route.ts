import { NextResponse } from "next/server";
import { createPublicBooking } from "@/lib/server/booking-service";
import {
  demoModeResponse,
  getServerBackend,
  internalErrorResponse,
} from "@/lib/server/api-helpers";
import { googleCalendarPort } from "@/lib/server/supabase-backend";

/** Crea una reserva `pending` desde el sitio público. */
export async function POST(request: Request) {
  const backend = getServerBackend();
  if (!backend) return demoModeResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  try {
    const res = await createPublicBooking(backend, googleCalendarPort, body);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status });
    }
    return NextResponse.json({ ok: true, booking: res.booking }, { status: 201 });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
