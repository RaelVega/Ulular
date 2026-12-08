/**
 * Avisos en tiempo real de cambios en la agenda.
 * - Supabase: Realtime (`postgres_changes`).
 *   · público → tabla `busy_slots` (espejo sin datos personales)
 *   · panel   → `bookings` y `blackout_dates` (RLS: solo staff recibe cambios)
 * - Demo: eventos del navegador (`ulular-bookings-updated`, `storage`).
 * Siempre hay respaldo por consulta periódica y al volver a la pestaña.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "../supabase/client";
import { isSupabaseConfigured } from "../supabase/config";

export type LiveScope = "public" | "admin";
/** `live`: conectado a Realtime · `polling`: solo consulta periódica. */
export type LiveStatus = "connecting" | "live" | "polling";

const TABLES: Record<LiveScope, string[]> = {
  public: ["busy_slots"],
  admin: ["bookings", "blackout_dates"],
};

/** Respaldo: cada cuánto se vuelve a consultar aunque no llegue nada. */
const POLL_MS: Record<LiveStatus, number> = {
  connecting: 30_000,
  polling: 30_000,
  live: 120_000,
};

export function subscribeAgendaChanges(
  scope: LiveScope,
  onChange: () => void,
  onStatus: (status: LiveStatus) => void,
): () => void {
  // En el panel, cada página ya escucha `ulular-bookings-updated`; aquí solo
  // se reenvían los cambios remotos (si no, se haría un ciclo de eventos).
  const listenWindow = scope === "public";
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Agrupa ráfagas (p. ej. una reserva + su bloqueo) en una sola recarga.
  const notify = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onChange, 250);
  };

  if (listenWindow) {
    window.addEventListener("ulular-bookings-updated", notify);
    window.addEventListener("storage", notify);
  }
  const cleanupWindow = () => {
    window.removeEventListener("ulular-bookings-updated", notify);
    window.removeEventListener("storage", notify);
    if (timer) clearTimeout(timer);
  };

  if (!isSupabaseConfigured()) {
    // En demo los cambios de otras pestañas llegan por `storage` al instante.
    onStatus("live");
    return cleanupWindow;
  }

  onStatus("connecting");
  const supabase = createSupabaseBrowserClient();
  const channel = supabase.channel(`agenda-${scope}-${Math.random().toString(36).slice(2, 8)}`);
  for (const table of TABLES[scope]) {
    channel.on("postgres_changes", { event: "*", schema: "public", table }, notify);
  }
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      onStatus("live");
      // Lo que cambió mientras se conectaba.
      notify();
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
      onStatus("polling");
    }
  });

  return () => {
    cleanupWindow();
    void supabase.removeChannel(channel);
  };
}

/**
 * Llama a `refresh` cuando cambia la agenda (en vivo), cada cierto tiempo como
 * respaldo y al volver a la pestaña. Devuelve el estado de la conexión y la
 * hora de la última actualización.
 */
export function useLiveAgenda(
  scope: LiveScope,
  refresh: () => void | Promise<unknown>,
): { status: LiveStatus; lastUpdate: number | null } {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let active = true;
    const run = () => {
      void Promise.resolve(refreshRef.current()).finally(() => {
        if (active) setLastUpdate(Date.now());
      });
    };
    const unsubscribe = subscribeAgendaChanges(scope, run, (s) => active && setStatus(s));
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", run);
    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", run);
    };
  }, [scope]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void Promise.resolve(refreshRef.current()).finally(() => setLastUpdate(Date.now()));
      }
    }, POLL_MS[status]);
    return () => window.clearInterval(id);
  }, [status]);

  return { status, lastUpdate };
}
