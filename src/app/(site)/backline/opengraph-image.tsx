import { renderOgCard } from "@/lib/og-card";

export const alt = "Ulular · Renta de backline y sonorización en Querétaro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderOgCard({ title: "backline y sonorización.", subtitle: "Baterías, amplificadores, consolas y microfonía · Querétaro" });
}
