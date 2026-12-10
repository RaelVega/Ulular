import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reserva tu ensayo en línea",
  description:
    "Aparta tu horario en la sala de ensayo de Ulular en Querétaro: $150 la hora, mínimo 1 hora. Elige día y hora, y confirma por WhatsApp.",
  alternates: { canonical: "/reservar" },
  openGraph: {
    images: ["/opengraph-image"],
    url: "/reservar",
    title: "Reserva tu ensayo en línea · Ulular Sala de Ensayo",
    description: "Aparta tu horario en la sala de ensayo de Ulular en Querétaro: $150 la hora.",
  },
};

export default function ReservarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
