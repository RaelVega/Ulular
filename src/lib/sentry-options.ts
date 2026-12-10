import type { ErrorEvent } from "@sentry/nextjs";

/**
 * Opciones comunes de Sentry (navegador, servidor y edge). Sin DSN, Sentry
 * no se inicia y el sitio funciona igual.
 *
 * Privacidad (ver /privacidad): nunca se envían nombres, teléfonos, correos,
 * cuerpos de petición ni cookies. Solo el error, la página y el navegador.
 */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || "";

const PHONE = /\+?\d[\d\s().-]{8,}\d/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

/** Borra teléfonos y correos de un texto. */
export function scrubText(text: string): string {
  return text.replace(EMAIL, "[correo]").replace(PHONE, "[teléfono]");
}

export function scrubEvent(event: ErrorEvent): ErrorEvent | null {
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
    const ua = event.request.headers?.["user-agent"];
    event.request.headers = ua ? { "user-agent": ua } : {};
  }
  delete event.user;
  for (const b of event.breadcrumbs ?? []) {
    if (b.message) b.message = scrubText(b.message);
    if (b.data) {
      delete b.data.body;
      if (typeof b.data.url === "string") b.data.url = b.data.url.split("?")[0];
    }
  }
  return event;
}

export function sentryBaseOptions() {
  return {
    dsn: SENTRY_DSN,
    enabled: Boolean(SENTRY_DSN),
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
    sendDefaultPii: false,
    // Solo errores (sin trazas de rendimiento): cabe de sobra en el plan gratuito.
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  };
}
