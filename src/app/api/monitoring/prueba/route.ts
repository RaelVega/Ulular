import { NextResponse } from "next/server";
import { getRequestStaffRole } from "@/lib/server/api-helpers";

export const dynamic = "force-dynamic";

/**
 * Error controlado para comprobar que el monitoreo (Sentry) avisa.
 * Solo staff con sesión: cualquier otra persona recibe 401.
 */
export async function GET() {
  if (!(await getRequestStaffRole())) {
    return NextResponse.json({ ok: false, error: "Necesitas iniciar sesión como staff." }, { status: 401 });
  }
  throw new Error("Prueba de monitoreo de Ulular (error controlado, se puede ignorar)");
}
