import { renderOgCard } from "@/lib/og-card";

export const alt = "Ulular · Live sessions para bandas en Querétaro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgCard({ title: "live sessions.", subtitle: "Tu sesión en vivo, editada o en 360° interactivo" });
}
