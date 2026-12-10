import type { Metadata } from "next";
import { fetchPublicSettingsServer } from "@/lib/data/settings-server";

export async function generateMetadata(): Promise<Metadata> {
  const { pricePerHour, minHours } = await fetchPublicSettingsServer();
  const price = `$${pricePerHour}`;
  return {
    title: "Reserva tu ensayo en línea",
    description: `Aparta tu horario en la sala de ensayo de Ulular en Querétaro: ${price} la hora, mínimo ${minHours} ${
      minHours === 1 ? "hora" : "horas"
    }. Elige día y hora, y confirma por WhatsApp.`,
    alternates: { canonical: "/reservar" },
    openGraph: {
      images: ["/opengraph-image"],
      url: "/reservar",
      title: "Reserva tu ensayo en línea · Ulular Sala de Ensayo",
      description: `Aparta tu horario en la sala de ensayo de Ulular en Querétaro: ${price} la hora.`,
    },
  };
}

export default function ReservarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
