import { SENTRY_DSN, sentryBaseOptions } from "@/lib/sentry-options";

/**
 * Errores del navegador. El SDK de Sentry (~90 KB) se descarga DESPUÉS de que
 * la página terminó de cargar, para no hacer más lenta la primera visita en
 * celular. Sin grabación de sesiones (replay) ni trazas.
 */
if (SENTRY_DSN && typeof window !== "undefined") {
  const start = () => {
    void import("@sentry/nextjs").then((Sentry) => {
      Sentry.init({
        ...sentryBaseOptions(),
        // Ruido conocido que no es un error del sitio.
        ignoreErrors: [
          "ResizeObserver loop limit exceeded",
          "ResizeObserver loop completed with undelivered notifications",
          /Failed to fetch/i,
          /Load failed/i,
          /NetworkError/i,
        ],
        denyUrls: [/extensions\//i, /^chrome:\/\//i, /^moz-extension:\/\//i, /^safari-extension:\/\//i],
      });
    });
  };
  const idle = () => {
    // Safari no tiene requestIdleCallback: ahí basta con esperar 2 s.
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(start, { timeout: 4000 });
    } else {
      setTimeout(start, 2000);
    }
  };
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}
