import { renderOgCard } from "@/lib/og-card";

export const alt = "Ulular · Transporte de equipo de audio en Querétaro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgCard({ title: "transporte de equipo.", subtitle: "Caja cerrada · Querétaro y alrededores · local y foráneo" });
}
