"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CursorEcho } from "@/components/ui/CursorEcho";
import { Logo } from "@/components/ui/Logo";
import { Rings } from "@/components/ui/Rings";
import { StudioIcon, type StudioIconName } from "@/components/ui/StudioIcon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  authenticateAdmin,
  authenticateAdminByEmail,
  computeAdminBookingStats,
  loadStoredStaffList,
  type AdminSession,
} from "@/lib/bookings-store";
import { listBookings } from "@/lib/data/admin";
import {
  onAdminAuthChange,
  resolveAdminAuth,
  signInWithGoogle,
  signOutAdmin,
} from "@/lib/data/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { STAFF_ROLE_LABEL } from "@/lib/supabase/types";

const ADMIN_NAV: {
  href: string;
  label: string;
  icon: StudioIconName;
  showPendingBadge?: boolean;
}[] = [
  { href: "/admin", label: "Hoy", icon: "dashboard" },
  {
    href: "/admin/reservas",
    label: "Reservas",
    icon: "clock",
    showPendingBadge: true,
  },
  { href: "/admin/eventos", label: "Eventos", icon: "calendar" },
  { href: "/admin/ajustes", label: "Ajustes y equipo", icon: "settings" },
  { href: "/reservar", label: "Ver sitio", icon: "external" },
];

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.4 9 5 12 5z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z"
      />
      <path
        fill="#FBBC05"
        d="M5.6 14.8c-.3-.8-.4-1.8-.4-2.8s.2-1.9.4-2.8L1.9 6.3C.7 8.7 0 10.3 0 12s.7 3.3 1.9 5.7l3.7-2.9z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.4-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"
      />
    </svg>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [showDevGooglePicker, setShowDevGooglePicker] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const [pendingCount, setPendingCount] = useState(0);
  const [pushStatus, setPushStatus] = useState<
    "idle" | "granted" | "unsupported"
  >("idle");

  // Con Supabase el acceso es solo con Google + allowlist en la BD; el PIN y
  // el selector de cuentas existen únicamente en modo demo.
  const hasSupabaseEnv = isSupabaseConfigured();
  const [unauthorizedEmail, setUnauthorizedEmail] = useState<string | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    const syncAuth = () => {
      resolveAdminAuth()
        .then((state) => {
          if (!active) return;
          setSession(state.status === "authorized" ? state.session : null);
          setUnauthorizedEmail(
            state.status === "unauthorized" ? state.email : null,
          );
        })
        .catch(() => {
          if (!active) return;
          setSession(null);
          setAuthError("No pudimos verificar tu sesión. Revisa tu conexión.");
        })
        .finally(() => {
          if (active) setAuthChecked(true);
        });
    };
    syncAuth();
    if (new URLSearchParams(window.location.search).has("auth_error")) {
      setAuthError("No se pudo completar el inicio de sesión con Google.");
    }
    const unsubscribe = onAdminAuthChange(syncAuth);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    const refresh = () => {
      listBookings()
        .then((list) => {
          if (active) setPendingCount(computeAdminBookingStats(list).pendingCount);
        })
        .catch(() => {});
    };
    refresh();
    // Con Supabase las reservas llegan desde otros dispositivos: refrescar al
    // volver a la pestaña y cada minuto.
    const interval = hasSupabaseEnv ? window.setInterval(refresh, 60_000) : undefined;
    window.addEventListener("ulular-bookings-updated", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      if (interval) window.clearInterval(interval);
      window.removeEventListener("ulular-bookings-updated", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [session, hasSupabaseEnv]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      setPushStatus("unsupported");
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (Notification.permission === "granted") {
      setPushStatus("granted");
    }
  }, []);

  const handleEnablePush = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setPushStatus("granted");
      new Notification("Ulular · Panel Admin activo", {
        body: "Recibirás avisos de nuevas reservas y cancelaciones en este dispositivo.",
      });
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    if (hasSupabaseEnv) {
      try {
        setIsConnectingGoogle(true);
        const res = await signInWithGoogle();
        if (!res.ok) {
          setAuthError(res.error);
          setIsConnectingGoogle(false);
        }
        return;
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "No se pudo conectar con Supabase";
        setAuthError(message);
        setIsConnectingGoogle(false);
        return;
      }
    }

    // Si aún no hay credenciales de Supabase en local, abrir selector directo de cuentas autorizadas
    setShowDevGooglePicker(true);
  };

  const handleSelectDevAccount = (email: string) => {
    setAuthError(null);
    const result = authenticateAdminByEmail(email);
    if (!result.ok) {
      setAuthError(result.error);
      return;
    }
    setSession(result.session);
    setShowDevGooglePicker(false);
  };

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const result = authenticateAdmin(emailInput, pinInput);
    if (!result.ok) {
      setAuthError(result.error);
      return;
    }
    setSession(result.session);
    setPinInput("");
  };

  const handleLogout = () => {
    setSession(null);
    setUnauthorizedEmail(null);
    void signOutAdmin();
  };

  if (!authChecked) {
    return <div className="min-h-svh bg-ink text-bone" />;
  }

  // Compuerta de seguridad: bloquea intrusos si no hay sesión activa
  if (!session) {
    const staffList = loadStoredStaffList();

    return (
      <div className="relative min-h-svh bg-ink text-bone flex flex-col justify-between p-5 sm:p-8 overflow-hidden">
        <CursorEcho />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 text-smoke opacity-10"
        >
          <Rings
            variant="static"
            strokeWidth={0.25}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[max(130vw,130svh)]"
          />
        </div>

        <header className="relative z-10 flex items-center justify-between border-b border-tolex pb-4">
          <Link href="/">
            <Logo variant="horizontal" />
            <span className="sr-only">, volver al sitio</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <Link
              href="/"
              className="px-3 py-2 border border-tolex bg-ink-2 text-ash hover:text-bone hover:border-bone font-mono-specs text-xs uppercase"
            >
              ← Sitio público
            </Link>
          </div>
        </header>

        <main className="relative z-10 my-auto py-10">
          <div className="max-w-md mx-auto border border-tolex bg-ink-2 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-tolex">
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 bg-bone" aria-hidden="true" />
                <span className="font-mono-specs text-xs uppercase tracking-[0.16em] text-bone">
                  Acceso Restringido · Cabina
                </span>
              </div>
              <span className="font-mono-specs text-[0.65rem] border border-tolex px-2 py-0.5 text-ash">
                ROLES & GOOGLE AUTH
              </span>
            </div>

            <h1 className="font-display-title text-3xl text-bone mt-4">
              consola <span className="text-bone">ulular.</span>
            </h1>
            <p className="font-mono-specs text-xs text-ash mt-1.5 leading-relaxed">
              {hasSupabaseEnv
                ? "Inicia sesión con la cuenta de Google que la sala dio de alta en el equipo."
                : "Modo demo (sin Supabase): entra con una cuenta de prueba o con la clave de cabina. Los datos viven solo en este navegador."}
            </p>

            {/* BOTÓN OFICIAL DE GOOGLE SIGN-IN */}
            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isConnectingGoogle}
                className="w-full min-h-[48px] px-4 border border-tolex bg-ink hover:border-bone hover:bg-ink-3 text-bone font-mono-specs text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-3 transition-all cursor-pointer shadow-md group"
              >
                <GoogleIcon className="w-5 h-5 shrink-0" />
                <span className="font-bold">
                  {isConnectingGoogle
                    ? "Conectando con Google..."
                    : "Iniciar sesión con Google"}
                </span>
              </button>

              {/* Selector de cuenta de prueba (modo local / simulador de Google) */}
              {showDevGooglePicker && (
                <div className="p-4 border border-bone/60 bg-ink space-y-2.5">
                  <p className="font-mono-specs text-[11px] text-bone font-bold uppercase tracking-wider">
                    Selecciona tu cuenta de Google autorizada:
                  </p>
                  <div className="divide-y divide-tolex/60 border border-tolex bg-ink-2">
                    {staffList.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => handleSelectDevAccount(member.email)}
                        className="w-full p-2.5 text-left flex items-center justify-between gap-2 hover:bg-ink-3 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-specs text-xs text-bone font-semibold truncate">
                            {member.name}
                          </p>
                          <p className="font-mono-specs text-[10px] text-ash truncate">
                            {member.email}
                          </p>
                        </div>
                        <span
                          className={`font-mono-specs text-[9px] px-1.5 py-0.5 uppercase border ${
                            member.role === "developer"
                              ? "border-bone bg-bone text-ink"
                              : member.role === "superadmin"
                                ? "border-bone text-bone"
                                : "border-tolex text-ash"
                          }`}
                        >
                          {STAFF_ROLE_LABEL[member.role]}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDevGooglePicker(false)}
                    className="font-mono-specs text-[10px] text-ash hover:text-bone underline cursor-pointer"
                  >
                    Cerrar selector
                  </button>
                </div>
              )}

              {unauthorizedEmail !== null && (
                <div className="p-3 border border-bone/60 bg-ink font-mono-specs text-xs text-bone space-y-2">
                  <p>
                    ▪ La cuenta{" "}
                    <strong>{unauthorizedEmail || "de Google"}</strong> no está
                    en el equipo de Ulular. Pide a la administración que te dé
                    de alta o entra con otra cuenta.
                  </p>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="text-ash hover:text-bone underline cursor-pointer"
                  >
                    Cerrar esta sesión
                  </button>
                </div>
              )}

              {hasSupabaseEnv && authError && (
                <div className="p-3 border border-bone bg-ink-3 font-mono-specs text-xs text-bone">
                  ▪ {authError}
                </div>
              )}
            </div>

            {!hasSupabaseEnv && (
            <>
            <div className="my-5 flex items-center gap-3">
              <span className="flex-1 h-px bg-tolex" />
              <span className="font-mono-specs text-[10px] text-ash uppercase tracking-wider">
                o con clave de cabina
              </span>
              <span className="flex-1 h-px bg-tolex" />
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <label className="block">
                <span className="font-label-caps text-xs text-bone block mb-1.5">
                  Correo Gmail autorizado
                </span>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="tu.correo@gmail.com"
                  className="w-full min-h-[44px] px-3.5 bg-ink border border-tolex text-bone font-mono-specs text-xs focus:border-bone"
                />
              </label>

              <label className="block">
                <span className="font-label-caps text-xs text-bone block mb-1.5">
                  Clave / PIN de acceso a cabina
                </span>
                <input
                  type="password"
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full min-h-[44px] px-3.5 bg-ink border border-tolex text-bone font-mono-specs text-xs focus:border-bone"
                />
              </label>

              {authError && (
                <div className="p-3 border border-bone bg-ink-3 font-mono-specs text-xs text-bone">
                  ▪ {authError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] bg-bone text-ink border-2 border-bone font-label-caps text-xs tracking-[0.16em] uppercase font-bold hover:opacity-90 transition-all cursor-pointer"
              >
                Desbloquear Consola Admin →
              </button>
            </form>
            </>
            )}

            <div className="mt-6 pt-4 border-t border-tolex space-y-2">
              <p className="font-mono-specs text-[0.68rem] text-ash leading-relaxed">
                <strong className="text-bone">Roles:</strong> Desarrollador,
                Administrador (la sala) y Staff (cabina).
              </p>
            </div>
          </div>
        </main>

        <footer className="relative z-10 text-center font-mono-specs text-[0.68rem] text-ash border-t border-tolex pt-4">
          Ulular Sala de Ensayo · Querétaro, Qro. · Sesión protegida
        </footer>
      </div>
    );
  }

  const roleBadgeStyle =
    session.role === "developer"
      ? "text-ink border-bone bg-bone font-bold"
      : session.role === "superadmin"
        ? "text-bone border-bone/60 bg-ink-3 font-bold"
        : "text-ash border-tolex bg-ink";

  return (
    <div className="min-h-svh bg-ink text-bone flex flex-col md:flex-row">
      <CursorEcho />

      {/* Menú lateral izquierdo fijo en desktop / barra superior compacta en móvil */}
      <aside
        aria-label="Menú lateral de administración"
        className="w-full md:w-64 md:min-h-svh md:sticky md:top-0 shrink-0 border-b md:border-b-0 md:border-r border-tolex bg-ink-2 flex flex-col justify-between p-5 sm:p-6"
      >
        <div>
          <div className="flex items-center justify-between gap-3 pb-5 border-b border-tolex">
            <Link href="/admin" aria-label="Inicio del panel admin">
              <Logo variant="horizontal" />
            </Link>
            <span
              className={`font-mono-specs text-[0.65rem] border px-1.5 py-0.5 uppercase tracking-wider ${roleBadgeStyle}`}
            >
              {STAFF_ROLE_LABEL[session.role]}
            </span>
          </div>

          <div className="mt-3 px-3 py-2 border border-tolex bg-ink flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono-specs text-[11px] text-bone font-semibold truncate">
                {session.name}
              </p>
              <p className="font-mono-specs text-[9px] text-ash truncate">
                {session.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Cerrar sesión y bloquear consola"
              className="px-2 py-1 border border-tolex text-[9px] font-mono-specs uppercase text-ash hover:text-bone hover:border-bone cursor-pointer shrink-0"
            >
              Salir
            </button>
          </div>

          <nav className="mt-4 flex md:flex-col gap-1.5 overflow-x-auto">
            {ADMIN_NAV.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 font-label-caps text-xs whitespace-nowrap transition-colors border-l-2 ${
                    active
                      ? "border-bone bg-ink-3 text-bone font-semibold"
                      : "border-transparent text-ash hover:text-bone hover:bg-ink-3/60"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <StudioIcon
                      name={item.icon}
                      className={`w-4 h-4 ${active ? "text-bone" : "text-ash"}`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.showPendingBadge && pendingCount > 0 && (
                    <span className="bg-bone text-ink font-mono-specs text-[10px] px-1.5 py-0.5 font-bold">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Estado de Notificaciones Push + Controles inferiores */}
        <div className="mt-6 pt-4 border-t border-tolex space-y-3">
          {pushStatus !== "unsupported" && (
            <button
              type="button"
              onClick={handleEnablePush}
              className={`w-full px-3 py-2 border font-mono-specs text-[10px] uppercase tracking-[0.12em] text-left cursor-pointer transition-colors flex items-center justify-between ${
                pushStatus === "granted"
                  ? "border-bone bg-bone text-ink"
                  : "border-tolex bg-ink text-ash hover:border-bone hover:text-bone"
              }`}
            >
              <span>
                {pushStatus === "granted"
                  ? "Avisos Push: Activos"
                  : "Activar Avisos Push"}
              </span>
              <span>●</span>
            </button>
          )}

          <div className="flex items-center justify-between gap-2">
            <ThemeToggle compact />
            <Link
              href="/"
              aria-label="Volver al sitio público"
              title="Volver al sitio público"
              className="inline-flex items-center justify-center w-10 h-10 border border-tolex bg-ink text-bone hover:border-bone hover:text-bone transition-colors"
            >
              <StudioIcon name="back" className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Área principal de trabajo */}
      <main className="flex-1 min-w-0 px-5 sm:px-8 lg:px-12 py-8 sm:py-10">
        {children}
      </main>
    </div>
  );
}
