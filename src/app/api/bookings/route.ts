import { after, NextResponse } from "next/server";
import { newBookingPush } from "@/lib/push-messages";
import { notifyStaff } from "@/lib/server/push";
import { createPublicBooking } from "@/lib/server/booking-service";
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
import { verifyTurnstile } from "@/lib/server/turnstile";

/** Crea una reserva `pending` desde el sitio público. */
export async function POST(request: Request) {
  const backend = getServerBackend();
  if (!backend) return demoModeResponse();

  if (bodyTooLarge(request, 8_000)) {
    return NextResponse.json({ ok: false, error: "Petición demasiado grande." }, { status: 413 });
  }

  // Freno anti-acaparamiento: por IP, por hora y por día.
  const ip = clientIp(request);
  for (const [suffix, limit, windowS] of [["h", 5, 3600], ["d", 15, 86400]] as const) {
    const rl = await rateLimit(`book:${suffix}:${ip}`, limit, windowS);
    if (!rl.ok) {
      return tooManyRequests(
        rl.retryAfter,
        "Hiciste varias reservas seguidas. Si necesitas más horarios, escríbenos por WhatsApp.",
      );
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const token = (body as { turnstileToken?: unknown } | null)?.turnstileToken;
  if (!(await verifyTurnstile(token, ip))) {
    return NextResponse.json(
      { ok: false, error: "No pudimos verificar que no eres un robot. Recarga la página e intenta de nuevo." },
      { status: 403 },
    );
  }

  try {
    const res = await createPublicBooking(backend, googleCalendarPort, body);
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.error }, { status: res.status });
    }
    // Aviso push al staff, después de responder (no hace esperar a la banda).
    const created = res.booking;
    after(() => notifyStaff(newBookingPush(created)));
    return NextResponse.json({ ok: true, booking: res.booking }, { status: 201 });
  } catch (err) {
    return internalErrorResponse(err);
  }
}
