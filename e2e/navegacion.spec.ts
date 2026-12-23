import { expect, test } from "@playwright/test";

test("el menú abre, se cierra con Esc y regresa el foco al botón", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Abrir menú" });
  await toggle.click();
  const menu = page.locator("#ulular-site-menu");
  await expect(menu).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar menú" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "Abrir menú" })).toBeFocused();
});

test("el menú lleva a las páginas de cada servicio", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.locator("#ulular-site-menu").getByRole("link", { name: /backline/i }).first().click();
  await expect(page).toHaveURL(/\/backline$/);
  await expect(page.locator("h1").first()).toBeVisible();
});

for (const [hash, target] of [
  ["#backline", "/backline"],
  ["#live-sessions", "/live-sessions"],
] as const) {
  test(`el enlace viejo /${hash} lleva a ${target}`, async ({ page }) => {
    await page.goto(`/${hash}`);
    await expect(page).toHaveURL(new RegExp(`${target}$`));
  });
}

test("las demás anclas del inicio no se redirigen", async ({ page }) => {
  await page.goto("/#horarios");
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/");
});

test("los botones del header miden al menos 44×44 px", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Abrir menú", /Cambiar a modo/, "Cambiar color de acento", /visión de color/]) {
    const box = await page.locator("header").getByRole("button", { name }).first().boundingBox();
    expect(box, `sin caja: ${String(name)}`).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});
