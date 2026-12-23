import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { KNOWN, collectErrors, hasHorizontalOverflow } from "./helpers";

const PAGES = [
  { path: "/", name: "inicio" },
  { path: "/reservar", name: "reservar" },
  { path: "/backline", name: "backline" },
  { path: "/live-sessions", name: "live sessions" },
  { path: "/transporte", name: "transporte" },
  { path: "/eventos", name: "eventos" },
  { path: "/privacidad", name: "aviso de privacidad" },
];

for (const { path, name } of PAGES) {
  test(`${name} carga sin errores, sin desbordes y sin fallas de accesibilidad`, async ({ page }) => {
    // /reservar: error de hidratación intermitente (~3 % de las cargas, solo en
    // producción). React se recupera solo. Pendiente de investigar: docs/STATUS.md.
    const errors = collectErrors(
      page,
      path === "/reservar" ? [KNOWN.demoCalendarSync, KNOWN.hydration] : [KNOWN.demoCalendarSync],
    );

    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    // "load" y no "networkidle": con caché fría, convertir las fotos a WebP tarda y no es lo que se prueba.
    await page.waitForLoadState("load");

    expect(await hasHorizontalOverflow(page), "la página se sale de lado").toBe(false);

    // Los iframes (YouTube, Maps) son de terceros: sus fallas no las podemos corregir.
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .exclude("iframe")
      .analyze();
    const violations = axe.violations.map(
      (v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`,
    );
    expect(violations, "fallas de accesibilidad (axe)").toEqual([]);

    expect(errors, "errores en la consola").toEqual([]);
  });
}

test("una ruta que no existe muestra la página 404 propia", async ({ page }) => {
  const res = await page.goto("/no-existe-esta-pagina");
  expect(res?.status()).toBe(404);
  await expect(page.locator("header")).toBeVisible();
  await expect(page.getByRole("link", { name: /inicio/i }).first()).toBeVisible();
});

test("cada página principal tiene su propia imagen para compartir", async ({ page }) => {
  const seen = new Set<string>();
  for (const path of ["/", "/backline", "/live-sessions", "/transporte", "/eventos", "/reservar"]) {
    await page.goto(path);
    const og = await page.locator('meta[property="og:image"]').first().getAttribute("content");
    expect(og, `${path} sin og:image`).toBeTruthy();
    const img = await page.request.get(new URL(og!).pathname + new URL(og!).search);
    expect(img.status(), `${path}: la imagen no carga`).toBe(200);
    expect(img.headers()["content-type"]).toContain("image/png");
    seen.add(new URL(og!).pathname);
  }
  expect(seen.size).toBe(6);
});
