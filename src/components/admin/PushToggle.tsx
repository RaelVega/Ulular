"use client";

import { useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type PushState =
  | "checking"
  | "unsupported"
  | "ios-install"
  | "denied"
  | "off"
  | "on"
  | "working";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

async function saveSubscription(sub: PushSubscription): Promise<string | null> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ subscription: sub.toJSON() }, { onConflict: "endpoint" });
  return error ? error.message : null;
}

/**
 * Avisos push del panel: cada dispositivo (computadora o celular) se suscribe
 * por separado y recibe un aviso cuando llega una reserva o una cancelación.
 */
export function PushToggle() {
  const live = isSupabaseConfigured() && Boolean(VAPID_PUBLIC_KEY);
  const [state, setState] = useState<PushState>("checking");
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("Notification" in window) || !("PushManager" in window)) {
      setState(isIos() && !isStandalone() ? "ios-install" : "unsupported");
      return;
    }
    const reg = await navigator.serviceWorker.register("/sw.js");
    if (Notification.permission === "denied") return setState("denied");
    if (!live) return setState(Notification.permission === "granted" ? "on" : "off");
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      // Re-guarda por si se borró en la BD (p. ej. al cambiar de cuenta).
      await saveSubscription(sub);
      setState("on");
    } else {
      setState("off");
    }
  }, [live]);

  useEffect(() => {
    refresh().catch(() => setState("unsupported"));
  }, [refresh]);

  const enable = async () => {
    setMessage(null);
    setState("working");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      if (!live) {
        // Modo demo: solo un aviso local de prueba.
        new Notification("Ulular · Panel activo", { body: "Modo demo: los avisos reales requieren Supabase." });
        setState("on");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        }));
      const err = await saveSubscription(sub);
      if (err) {
        setMessage(`No se pudo guardar este dispositivo: ${err}`);
        setState("off");
        return;
      }
      setState("on");
      setMessage("Listo: este dispositivo recibirá los avisos.");
    } catch {
      setMessage("No se pudieron activar los avisos en este navegador.");
      setState("off");
    }
  };

  const disable = async () => {
    setMessage(null);
    setState("working");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        if (live) {
          await createSupabaseBrowserClient()
            .from("push_subscriptions")
            .delete()
            .eq("endpoint", sub.endpoint);
        }
        await sub.unsubscribe();
      }
      setState("off");
      setMessage("Avisos desactivados en este dispositivo.");
    } catch {
      setState("on");
    }
  };

  const test = async () => {
    setMessage(null);
    const res = await fetch("/api/push/test", { method: "POST" }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setMessage(data?.ok ? "Aviso de prueba enviado: debe llegarte en unos segundos." : data?.error ?? "No se pudo enviar el aviso de prueba.");
  };

  const base =
    "w-full px-3 py-2 border font-mono-specs text-[10px] uppercase tracking-[0.12em] text-left cursor-pointer transition-colors flex items-center justify-between";

  return (
    <div className="space-y-2" aria-live="polite">
      {state === "on" ? (
        <>
          <div className={`${base} border-bone bg-bone text-ink cursor-default`}>
            <span>Avisos: activos aquí</span>
            <span aria-hidden="true">●</span>
          </div>
          <div className="flex gap-3 font-mono-specs text-[10px] uppercase tracking-[0.1em]">
            {live && (
              <button type="button" onClick={test} className="text-ash hover:text-bone underline underline-offset-4 cursor-pointer">
                Probar aviso
              </button>
            )}
            <button type="button" onClick={disable} className="text-ash hover:text-bone underline underline-offset-4 cursor-pointer">
              Desactivar
            </button>
          </div>
        </>
      ) : state === "off" || state === "working" ? (
        <button
          type="button"
          onClick={enable}
          disabled={state === "working"}
          className={`${base} border-tolex bg-ink text-ash hover:border-bone hover:text-bone disabled:opacity-60`}
        >
          <span>{state === "working" ? "Activando…" : "Activar avisos de reservas"}</span>
          <span aria-hidden="true">●</span>
        </button>
      ) : state === "ios-install" ? (
        <p className="font-mono-specs text-[10px] leading-relaxed text-ash">
          En iPhone: toca Compartir → «Agregar a pantalla de inicio», abre el panel desde ese ícono y
          activa los avisos ahí.
        </p>
      ) : state === "denied" ? (
        <p className="font-mono-specs text-[10px] leading-relaxed text-ash">
          Los avisos están bloqueados en este navegador. Permítelos en la configuración del sitio
          (candado junto a la dirección) y recarga.
        </p>
      ) : state === "unsupported" ? (
        <p className="font-mono-specs text-[10px] leading-relaxed text-ash">
          Este navegador no admite avisos push.
        </p>
      ) : null}
      {message && <p className="font-mono-specs text-[10px] leading-relaxed text-bone">{message}</p>}
    </div>
  );
}
