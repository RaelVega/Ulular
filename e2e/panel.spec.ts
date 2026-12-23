import { expect, test } from "@playwright/test";
import { freezeClock } from "./helpers";

// Cuentas y PIN ficticios del modo demo (src/lib/bookings-store.ts). Con
// Supabase este acceso no existe: solo Google + lista del equipo.
const DEMO_EMAIL = "administracion@ulular.demo";
const DEMO_PIN = "demo";

test("el panel rechaza un PIN equivocado", async ({ page }) => {
  await page.goto("/admin");
  await page.getByPlaceholder("tu.correo@gmail.com").fill(DEMO_EMAIL);
  await page.getByPlaceholder("••••••••••").fill("equivocado");
  await page.getByRole("button", { name: /Desbloquear Consola Admin/ }).click();
  await expect(page.getByPlaceholder("••••••••••")).toBeVisible();
  await expect(page.getByText(/▪/).first()).toBeVisible();
});

test("en el panel aparecen las reservas pendientes", async ({ page }) => {
  await freezeClock(page);
  await page.goto("/admin");
  await page.getByPlaceholder("tu.correo@gmail.com").fill(DEMO_EMAIL);
  await page.getByPlaceholder("••••••••••").fill(DEMO_PIN);
  await page.getByRole("button", { name: /Desbloquear Consola Admin/ }).click();
  await expect(page.getByPlaceholder("••••••••••")).toHaveCount(0);

  await page.goto("/admin/reservas");
  // La agenda abre como calendario (en celular, de un día); la lista muestra todo.
  await page.getByRole("tab", { name: "Lista" }).click();
  // Reserva de muestra pendiente del modo demo.
  await expect(page.getByText("Los Ecos del Centro").locator("visible=true").first()).toBeVisible();
});
