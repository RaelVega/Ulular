/**
 * Acceso al panel admin.
 * - Supabase: Google OAuth real; el rol sale de `current_staff_member()` (BD).
 * - Demo: PIN / selector de cuentas en `sessionStorage` (solo para desarrollo).
 */
import {
  loadAdminSession,
  logoutAdminSession,
  type AdminSession,
} from "../bookings-store";
import { createSupabaseBrowserClient } from "../supabase/client";
import { isSupabaseConfigured } from "../supabase/config";
import type { StaffRole } from "../supabase/types";

export type AdminAuthState =
  | { status: "signed_out" }
  | { status: "authorized"; session: AdminSession }
  /** Inició sesión con Google, pero su correo no está en `staff_members`. */
  | { status: "unauthorized"; email: string };

export async function resolveAdminAuth(): Promise<AdminAuthState> {
  if (!isSupabaseConfigured()) {
    const session = loadAdminSession();
    return session ? { status: "authorized", session } : { status: "signed_out" };
  }
  const supabase = createSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed_out" };

  const { data, error } = await supabase.rpc("current_staff_member");
  const member = Array.isArray(data)
    ? (data[0] as { email: string; full_name: string | null; role: StaffRole } | undefined)
    : undefined;
  if (error || !member) {
    return { status: "unauthorized", email: user.email ?? "" };
  }
  return {
    status: "authorized",
    session: {
      email: member.email,
      name:
        member.full_name ||
        (user.user_metadata?.full_name as string | undefined) ||
        member.email,
      role: member.role,
      loggedInAt: user.last_sign_in_at ?? new Date().toISOString(),
    },
  };
}

/** Escucha cambios de sesión (login/logout, otra pestaña). Devuelve `unsubscribe`. */
export function onAdminAuthChange(callback: () => void): () => void {
  window.addEventListener("ulular-auth-updated", callback);
  let unsubscribeSupabase: (() => void) | undefined;
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        callback();
      }
    });
    unsubscribeSupabase = () => data.subscription.unsubscribe();
  }
  return () => {
    window.removeEventListener("ulular-auth-updated", callback);
    unsubscribeSupabase?.();
  };
}

export async function signInWithGoogle(): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback?next=/admin`,
      queryParams: { prompt: "select_account" },
    },
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function signOutAdmin(): Promise<void> {
  logoutAdminSession();
  if (isSupabaseConfigured()) {
    try {
      await createSupabaseBrowserClient().auth.signOut();
    } catch {
      // sin conexión: la sesión local ya se limpió
    }
  }
  window.dispatchEvent(new Event("ulular-auth-updated"));
}
