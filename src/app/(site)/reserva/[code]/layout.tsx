import type { Metadata } from "next";

// Estado de una reserva concreta: privado, nunca indexar.
export const metadata: Metadata = {
  title: "Estado de tu reserva",
  robots: { index: false, follow: false },
};

export default function ReservaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
