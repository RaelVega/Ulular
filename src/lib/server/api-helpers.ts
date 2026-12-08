import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../supabase/server";
import type { StaffRole } from "../supabase/types";
import type { BookingsBackend } from "./booking-service";
import { createSupabaseBookingsBackend } from "./supabase-backend";

/** ¿Puede el servidor hablar con Supabase usando la service role? */
export function isSupabaseServerConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function demoModeResponse() {
  return NextResponse.json(
    {
      ok: false,
      mode: "demo",
      error:
        "Supabase no está configurado en el servidor (faltan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY).",
    },
    { status: 503 },
  );
}

export function getServerBackend(): BookingsBackend | null {
  return isSupabaseServerConfigured() ? createSupabaseBookingsBackend() : null;
}

export function internalErrorResponse(err: unknown) {
  console.error("[api] error interno:", err);
  return NextResponse.json(
    { ok: false, error: "Error interno. Intenta de nuevo en un momento." },
    { status: 500 },
  );
}

/** Rol de staff de la sesión (cookies de Supabase Auth) o null. */
export async function getRequestStaffRole(): Promise<StaffRole | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase.rpc("current_staff_role");
    if (error) return null;
    return (data as StaffRole | null) ?? null;
  } catch {
    return null;
  }
}
