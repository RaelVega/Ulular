import { expect, test, type Page } from "@playwright/test";
import { KNOWN, MONDAY, THURSDAY, collectErrors, freezeClock, truncatedButtons } from "./helpers";

async function openDay(page: Page, date: string) {
  await freezeClock(page);
  await page.goto("/reservar");
  await page.getByLabel(/Otra fecha/).fill(date);
}

test("reservar de punta a punta y cancelar desde la página de estado", async ({ page }) => {
  // Con el reloj fijo, la hidratación siempre difiere del HTML del servidor (ver KNOWN).
  const errors = collectErrors(page, [KNOWN.demoCalendarSync, KNOWN.hydration]);
  await openDay(page, THURSDAY);

  // Paso 1 → 2
  await page.getByRole("button", { name: /Elegir hora de inicio/ }).click();
  await expect(page.getByText("1. Selecciona tu hora de entrada")).toBeVisible();

  // La reserva de muestra del jueves (18–20) aparece ocupada.
  const busy = page.getByRole("button", { name: /^18:00 – 19:00/ });
  await expect(busy).toBeDisabled();
  await expect(busy).toContainText("OCUPADO");

  // Paso 2: 21:00, dos horas.
  await page.getByRole("button", { name: /^21:00 – 22:00/ }).click();
  await page.getByRole("button", { name: /^2 horas · \$300 MXN/ }).click();
  await expect(page.getByText(/21:00 – 23:00/).first()).toBeVisible();
  await page.getByRole("button", { name: /Continuar a tus datos/ }).click();

  // Paso 3: datos.
  await expect(page.getByRole("heading", { name: "confirma tus datos." })).toBeVisible();
  await page.getByPlaceholder("Ej. Los Ecos / Proyecto Solista").fill("Prueba E2E");
  await page.getByPlaceholder("Nombre de quien aparta").fill("Persona de prueba");
  await page.getByPlaceholder("442 000 0000").fill("442 000 1234");
  await page.getByRole("checkbox").check();
  expect(await truncatedButtons(page), "botones con el texto cortado en el paso 3").toEqual([]);
  await page.getByRole("button", { name: /Apartar horario \(\$300 MXN\)/ }).click();

  // Paso 4: reserva recibida con código.
  await expect(page.getByRole("heading", { name: "reserva recibida." })).toBeVisible();
  const statusLink = page.getByRole("link", { name: /Ver página de estado/ });
  const href = await statusLink.getAttribute("href");
  expect(href).toMatch(/^\/reserva\/UL-[A-Z0-9]+$/);

  // El horario ya no se puede volver a apartar.
  await page.goto("/reservar");
  await page.getByLabel(/Otra fecha/).fill(THURSDAY);
  await page.getByRole("button", { name: /Elegir hora de inicio/ }).click();
  await expect(page.getByRole("button", { name: /^21:00 – 22:00/ })).toBeDisabled();

  // Página de estado → cancelar.
  await page.goto(href!);
  await expect(page.getByText("Prueba E2E").first()).toBeVisible();
  await page.getByRole("button", { name: "Cancelar reserva" }).click();
  const confirm = page.getByRole("button", { name: "Sí, cancelar ensayo" });
  await expect(confirm).toBeDisabled();

  // Dígitos equivocados: no cancela.
  await page.getByLabel("Últimos 4 dígitos de tu WhatsApp").fill("9999");
  await confirm.click();
  await expect(page.getByRole("button", { name: "Sí, cancelar ensayo" })).toBeVisible();

  await page.getByLabel("Últimos 4 dígitos de tu WhatsApp").fill("1234");
  await confirm.click();
  await expect(page.getByText(/cancelada a tiempo/)).toBeVisible();

  // Y el horario vuelve a quedar libre.
  await page.goto("/reservar");
  await page.getByLabel(/Otra fecha/).fill(THURSDAY);
  await page.getByRole("button", { name: /Elegir hora de inicio/ }).click();
  await expect(page.getByRole("button", { name: /^21:00 – 22:00/ })).toBeEnabled();

  expect(errors).toEqual([]);
});

test("no deja apartar con un WhatsApp inválido ni sin aceptar los lineamientos", async ({ page }) => {
  await openDay(page, THURSDAY);
  await page.getByRole("button", { name: /Elegir hora de inicio/ }).click();
  await page.getByRole("button", { name: /^17:00 – 18:00/ }).click();
  await page.getByRole("button", { name: /Continuar a tus datos/ }).click();

  await page.getByPlaceholder("Ej. Los Ecos / Proyecto Solista").fill("Prueba E2E");
  await page.getByPlaceholder("442 000 0000").fill("12345");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Apartar horario/ }).click();
  await expect(page.getByRole("heading", { name: "reserva recibida." })).toHaveCount(0);
  await expect(page.getByText(/10 dígitos/).first()).toBeVisible();

  await page.getByPlaceholder("442 000 0000").fill("442 000 1234");
  await page.getByRole("checkbox").uncheck();
  await page.getByRole("button", { name: /Apartar horario/ }).click();
  await expect(page.getByRole("heading", { name: "reserva recibida." })).toHaveCount(0);
});

test("un día cerrado en Ajustes (por defecto el lunes) se pide por WhatsApp", async ({ page }) => {
  await openDay(page, MONDAY);
  await expect(page.getByText("Solo con reserva anticipada", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Elegir hora de inicio/ })).toHaveCount(0);
  const wa = page.getByRole("link", { name: /Pedir horario por WhatsApp/ });
  await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/52\d{10}\?text=/);
});
