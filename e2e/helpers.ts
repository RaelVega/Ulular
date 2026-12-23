import type { Page } from "@playwright/test";

/**
 * Reloj fijo: miércoles 6 de enero de 2027, 12:00 en Querétaro. Así el
 * calendario de reservas siempre muestra los mismos días y las reservas de
 * muestra del modo demo caen en lugares conocidos:
 *   - jueves 7, 18:00–20:00 (pendiente)
 *   - viernes 8, 18:00–20:00 (confirmada)
 */
export const NOW = new Date("2027-01-06T12:00:00-06:00");
export const THURSDAY = "2027-01-07";
export const MONDAY = "2027-01-11";

export async function freezeClock(page: Page): Promise<void> {
  await page.clock.setFixedTime(NOW);
}

/**
 * Errores conocidos y explicados. Cada uno lleva su razón; no agregar nada aquí
 * sin entender de dónde viene.
 */
export const KNOWN = {
  /** Modo demo + build de producción: la ruta se apaga a propósito (sin Supabase
   *  cualquiera podría inventar reservas en Calendar). El cliente lo ignora. */
  demoCalendarSync: /^http 503: \/api\/calendar\/sync$/,
  /** Error de hidratación de React. Con `freezeClock` es de la prueba: el
   *  servidor armó la página con la fecha real y el navegador con la fija. */
  hydration: /Minified React error #418/,
};

/** Junta los errores de consola y de página para revisarlos al final. */
export function collectErrors(page: Page, ignore: RegExp[] = [KNOWN.demoCalendarSync]): string[] {
  const errors: string[] = [];
  const push = (msg: string) => {
    if (!ignore.some((re) => re.test(msg))) errors.push(msg);
  };
  page.on("pageerror", (err) => push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    // El detalle de las peticiones fallidas se registra abajo, con su URL.
    if (msg.type() === "error" && !msg.text().startsWith("Failed to load resource")) {
      push(`console: ${msg.text()}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400) push(`http ${res.status()}: ${new URL(res.url()).pathname}`);
  });
  return errors;
}

/** ¿La página se sale de lado? (el error de responsive más común). */
export async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
}

/** Botones visibles cuyo texto no cabe (se corta, como pasó con «ARTAR HORARIO»). */
export async function truncatedButtons(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".ulular-btn, button, a[role=button]")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const style = getComputedStyle(el);
        if (style.visibility === "hidden" || style.opacity === "0") return false;
        return el.scrollWidth > el.clientWidth + 1;
      })
      .map((el) => `${(el.textContent ?? "").trim().slice(0, 40)} (${el.clientWidth} < ${el.scrollWidth} px)`),
  );
}
