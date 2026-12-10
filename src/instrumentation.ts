import * as Sentry from "@sentry/nextjs";
import { SENTRY_DSN, sentryBaseOptions } from "@/lib/sentry-options";

/** Errores del servidor (rutas de API, páginas renderizadas en el servidor). */
export async function register() {
  if (!SENTRY_DSN) return;
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    Sentry.init(sentryBaseOptions());
  }
}

export const onRequestError = Sentry.captureRequestError;
