"use client";

import { useEffect } from "react";
import { WHATSAPP_DISPLAY } from "@/lib/constants";

/** Último recurso: el layout raíz falló. Solo depende de constantes puras para que siempre cargue. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Carga diferida: Sentry no pesa en las páginas que no fallan.
    void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
  }, [error]);
  return (
    <html lang="es-MX">
      <body style={{ margin: 0, background: "#0a0a0a", color: "#f2efe8", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 640, margin: "0 auto", padding: "96px 24px" }}>
          <p style={{ fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: "#9a9a9a" }}>
            Ulular Sala de Ensayo
          </p>
          <h1 style={{ fontSize: 40, lineHeight: 1.05, margin: "12px 0 16px" }}>Algo salió mal.</h1>
          <p>Recarga la página en un momento. Si el problema sigue, escríbenos por WhatsApp al {WHATSAPP_DISPLAY}.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 24, minHeight: 48, padding: "0 20px", background: "#f2efe8", color: "#0a0a0a", border: 0, fontWeight: 700, cursor: "pointer" }}
          >
            Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  );
}
