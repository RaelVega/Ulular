import { NextResponse } from "next/server";
import { cancelPublicBooking } from "@/lib/server/booking-service";
import {
  demoModeResponse,
  getServerBackend,
  internalErrorResponse,
} from "@/lib/server/api-helpers";
import { googleCalendarPort } from "@/lib/server/supabase-backend";

/** Cancela una reserva con su código + últimos 4 dígitos del WhatsApp. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const backend = getServerBackend();
  if (!backend) return demoModeResponse();

  let body: { phoneLast4?: unknown } = {};
  try {
    body = (await request.json()) as { phoneLast4?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const { code } = await params;
  try {
    const res = await cancelPublicBooking(
      backend,
      googleCalendarPort,
      decodeURIComponent(code),
      body.phoneLast4,
    );
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status });
    }
    return NextResponse.json({ ok: true, booking: res.booking });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
