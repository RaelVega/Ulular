import { renderOgCard } from "@/lib/og-card";

export const alt = "Ulular · Cartelera de eventos y tocadas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgCard({ title: "cartelera.", subtitle: "Tocadas, open mic y live sessions · Querétaro" });
}
