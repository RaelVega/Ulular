"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { WHATSAPP_NUMBER } from "@/lib/constants";

/** Error inesperado dentro del sitio: mantiene header y footer. */
export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Queda en los logs del navegador / del proveedor de monitoreo.
    console.error("[sitio] error inesperado", error.digest ?? "", error);
    void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error));
  }, [error]);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 sm:px-8 lg:px-12 py-24">
      <p className="font-mono-specs text-xs uppercase tracking-[0.16em] text-ash">Algo falló</p>
      <h1 className="mt-3 font-display-title text-[clamp(2.5rem,8vw,5rem)] leading-[0.95] text-bone">
        se nos fue <span className="text-accent">el volumen.</span>
      </h1>
      <p className="mt-5 max-w-xl text-bone">
        Tuvimos un problema al cargar esta página. Intenta de nuevo; si sigue fallando, escríbenos por
        WhatsApp y te ayudamos a reservar.
      </p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Button onClick={reset}>Intentar de nuevo</Button>
        <Button href={`https://wa.me/${WHATSAPP_NUMBER}`} variant="secondary">
          Escribir por WhatsApp
        </Button>
      </div>
      {error.digest && (
        <p className="mt-6 font-mono-specs text-[11px] text-ash">Referencia: {error.digest}</p>
      )}
    </section>
  );
}
