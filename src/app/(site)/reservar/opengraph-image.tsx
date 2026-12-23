import { renderOgCard } from "@/lib/og-card";
import { fetchPublicSettingsServer } from "@/lib/data/settings-server";

export const alt = "Ulular · Aparta tu ensayo en línea";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const { pricePerHour } = await fetchPublicSettingsServer();
  return renderOgCard({ title: "aparta tu ensayo.", subtitle: `$${pricePerHour} la hora · Elige día y hora en línea` });
}
