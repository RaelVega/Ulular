import { after, NextResponse } from "next/server";
import { cancelledBookingPush } from "@/lib/push-messages";
import { notifyStaff } from "@/lib/server/push";
import { cancelPublicBooking } from "@/lib/server/booking-service";
import {
  demoModeResponse,
  getServerBackend,
  internalErrorResponse,
} from "@/lib/server/api-helpers";
import { googleCalendarPort } from "@/lib/server/supabase-backend";
import {
  bodyTooLarge,
  clientIp,
  rateLimit,
  tooManyRequests,
} from "@/lib/server/rate-limit";

/** Cancela una reserva con su código + últimos 4 dígitos del WhatsApp. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const backend = getServerBackend();
  if (!backend) return demoModeResponse();

  if (bodyTooLarge(request, 2_000)) {
    return NextResponse.json({ ok: false, error: "Petición demasiado grande." }, { status: 413 });
  }

  const { code } = await params;
  const codeKey = decodeURIComponent(code).toUpperCase().slice(0, 32);
  // Anti fuerza bruta de los 4 dígitos: por IP y por código de reserva.
  const byIp = await rateLimit(`cancel:ip:${clientIp(request)}`, 10, 3600);
  if (!byIp.ok) return tooManyRequests(byIp.retryAfter);
  const byCode = await rateLimit(`cancel:code:${codeKey}`, 5, 3600);
  if (!byCode.ok) {
    return tooManyRequests(
      byCode.retryAfter,
      "Demasiados intentos para esta reserva. Espera una hora o escríbenos por WhatsApp.",
    );
  }

  let body: { phoneLast4?: unknown } = {};
  try {
    body = (await request.json()) as { phoneLast4?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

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
    const cancelled = res.booking;
    after(() => notifyStaff(cancelledBookingPush(cancelled)));
    return NextResponse.json({ ok: true, booking: res.booking });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
