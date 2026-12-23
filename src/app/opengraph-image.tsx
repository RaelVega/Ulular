import { renderOgCard } from "@/lib/og-card";
import { fetchPublicSettingsServer } from "@/lib/data/settings-server";

export const alt = "Ulular · Sala de ensayo en Querétaro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Tarjeta para compartir en redes (WhatsApp, Facebook, X). Cada página principal tiene la suya. */
export default async function OpengraphImage() {
  const { pricePerHour } = await fetchPublicSettingsServer();
  return renderOgCard({ title: null, subtitle: `Querétaro · $${pricePerHour} la hora · Aparta tu horario en línea` });
}
