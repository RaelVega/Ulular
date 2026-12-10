import type { Metadata } from "next";
import { EventsSection } from "@/components/site/EventsSection";
import { fetchPublicEventsServer } from "@/lib/data/events-server";
import { PizzaFlyer } from "@/components/site/PizzaFlyer";
import { Rings } from "@/components/ui/Rings";

export const metadata: Metadata = {
  title: "Eventos y tocadas",
  description:
    "Próximos eventos, tocadas, open mic, Ulular Live Sessions y archivo de eventos pasados en Ulular Sala de Ensayo y Ulular Napule Pizza (Querétaro).",
  alternates: { canonical: "/eventos" },
  openGraph: {
    images: ["/opengraph-image"], url: "/eventos", title: "Eventos y tocadas · Ulular Sala de Ensayo", description:
    "Próximos eventos, tocadas, open mic, Ulular Live Sessions y archivo de eventos pasados en Ulular Sala de Ensayo y Ulular Napule Pizza (Querétaro)." },
};

export const revalidate = 300;

export default async function EventosPage() {
  return (
    <>
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 pt-[calc(6rem+env(safe-area-inset-top))] pb-20 sm:pb-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 text-smoke opacity-15"
        >
          <Rings
            variant="static"
            strokeWidth={0.25}
            className="absolute -right-[35vw] -top-[10vw] w-[max(110vw,110svh)] lg:w-[80vw]"
          />
        </div>
        <div className="relative max-w-7xl mx-auto">
          <h1 className="sr-only">Eventos y tocadas en Ulular</h1>
          <EventsSection showAll initialEvents={await fetchPublicEventsServer()} />
        </div>
      </section>

      {/* Foro + pizzería y canal de difusión: donde se anuncian las tocadas */}
      <section className="relative overflow-hidden border-t border-tolex px-5 sm:px-8 lg:px-16 py-20 sm:py-28 bg-ink-2">
        <div className="max-w-7xl mx-auto">
          <PizzaFlyer />
        </div>
      </section>
    </>
  );
}
