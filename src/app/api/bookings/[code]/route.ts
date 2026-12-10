import { NextResponse } from "next/server";
import { getPublicBookingByCode } from "@/lib/server/booking-service";
import {
  demoModeResponse,
  getServerBackend,
  internalErrorResponse,
} from "@/lib/server/api-helpers";
import { googleCalendarPort } from "@/lib/server/supabase-backend";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

/** Estado público de una reserva (sin teléfono ni notas). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const backend = getServerBackend();
  if (!backend) return demoModeResponse();

  const rl = await rateLimit(`lookup:${clientIp(request)}`, 30, 60);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);

  const { code } = await params;
  try {
    const booking = await getPublicBookingByCode(
      backend,
      googleCalendarPort,
      decodeURIComponent(code),
    );
    if (!booking) {
      return NextResponse.json(
        { ok: false, error: "No encontramos una reserva con ese código." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, booking });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
