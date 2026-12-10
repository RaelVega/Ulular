import { NextResponse } from "next/server";
import { getGoogleCalendarCredentials } from "@/lib/google-calendar";
import { getRequestStaffRole, isSupabaseServerConfigured } from "@/lib/server/api-helpers";

export const dynamic = "force-dynamic";

/** Estado de la conexión con Google Calendar. Solo staff (expone la cuenta de servicio). */
export async function GET() {
  if (isSupabaseServerConfigured() && !(await getRequestStaffRole())) {
    return NextResponse.json(
      { ok: false, error: "Necesitas iniciar sesión como staff." },
      { status: 401 },
    );
  }

  const creds = getGoogleCalendarCredentials();
  return NextResponse.json({
    ok: true,
    configured: creds !== null,
    mode: creds ? "live" : "simulated",
    serviceAccountEmail: creds?.clientEmail ?? null,
    calendarId: creds?.calendarId ?? process.env.GOOGLE_CALENDAR_ID ?? null,
  });
}
