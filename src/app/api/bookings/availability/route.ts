import { NextResponse } from "next/server";
import { getDayAvailability, MAX_AVAILABILITY_DAYS } from "@/lib/server/booking-service";
import {
  demoModeResponse,
  getServerBackend,
  internalErrorResponse,
} from "@/lib/server/api-helpers";
import { googleCalendarPort } from "@/lib/server/supabase-backend";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Horarios ocupados de un día (o de `days` días seguidos, para la vista semanal). Pública: no expone nombres ni teléfonos, solo
 * intervalos `{ start, end }`.
 */
export async function GET(request: Request) {
  const backend = getServerBackend();
  if (!backend) return demoModeResponse();

  const rl = await rateLimit(`avail:${clientIp(request)}`, 60, 60);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);

  const params = new URL(request.url).searchParams;
  const dateStr = params.get("date") ?? "";
  const days = Number(params.get("days") ?? "1");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json(
      { ok: false, error: "Parámetro date (YYYY-MM-DD) requerido." },
      { status: 400 },
    );
  }

  if (!Number.isInteger(days) || days < 1 || days > MAX_AVAILABILITY_DAYS) {
    return NextResponse.json(
      { ok: false, error: `Parámetro days debe ser un entero de 1 a ${MAX_AVAILABILITY_DAYS}.` },
      { status: 400 },
    );
  }

  try {
    const availability = await getDayAvailability(backend, googleCalendarPort, dateStr, days);
    return NextResponse.json({ ok: true, ...availability });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
