import { NextResponse } from "next/server";
import { buildQueretaroIso } from "@/lib/bookings-engine";
import { queryGoogleCalendarFreeBusy } from "@/lib/google-calendar";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dateStr = searchParams.get("date");
  const days = Number(searchParams.get("days") ?? "1");

  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json(
      { ok: false, error: "Parámetro date (YYYY-MM-DD) requerido." },
      { status: 400 },
    );
  }

  if (!Number.isInteger(days) || days < 1 || days > 14) {
    return NextResponse.json(
      { ok: false, error: "Parámetro days debe ser un entero de 1 a 14." },
      { status: 400 },
    );
  }

  const timeMinIso = buildQueretaroIso(dateStr, 0);
  const timeMaxIso = buildQueretaroIso(dateStr, days * 24);

  // El calendario sale solo de GOOGLE_CALENDAR_ID: este endpoint es público y
  // no debe permitir consultar la agenda de otros calendarios.
  const result = await queryGoogleCalendarFreeBusy({ timeMinIso, timeMaxIso });

  return NextResponse.json({
    ok: true,
    date: dateStr,
    mode: result.mode,
    busy: result.busy,
  });
}
