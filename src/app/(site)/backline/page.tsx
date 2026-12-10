import type { Metadata } from "next";
import Image from "next/image";
import { BacklineCatalog } from "@/components/site/BacklineCatalog";
import { Button } from "@/components/ui/Button";
import { Rings } from "@/components/ui/Rings";
import { SectionArc } from "@/components/ui/SectionArc";
import { StudioIcon, type StudioIconName } from "@/components/ui/StudioIcon";
import { BACKLINE_ITEMS } from "@/lib/backline-catalog";
import { buildServiceInquiryWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Renta de backline y sonorización de eventos",
  description:
    "Renta de backline en Querétaro: baterías, amplificadores, cabezales, gabinetes, consolas, microfonía y monitoreo inalámbrico. Sonorizamos tu evento completo. Cotiza por WhatsApp.",
  alternates: { canonical: "/backline" },
  openGraph: {
    images: ["/opengraph-image"], url: "/backline", title: "Renta de backline y sonorización de eventos · Ulular Sala de Ensayo", description:
    "Renta de backline en Querétaro: baterías, amplificadores, cabezales, gabinetes, consolas, microfonía y monitoreo inalámbrico. Sonorizamos tu evento completo. Cotiza por WhatsApp." },
};

const QUOTE_URL = buildServiceInquiryWhatsAppUrl(
  "renta de backline o sonorización completa de evento",
);

/** Fotos del collage del hero (equipos del catálogo). */
const HERO_IDS = [
  "bateria-pearl-forum",
  "gabinete-marshall-4x12",
  "amp-fender-rumble-500w",
  "mezcladora-behringer-xenyx-x2442",
];

const INCLUDES: { icon: StudioIconName; label: string }[] = [
  { icon: "pa", label: "Sonorización completa para eventos" },
  { icon: "drums", label: "Baterías completas y shell packs" },
  { icon: "amps", label: "Amplificadores de guitarra y bajo" },
  { icon: "speaker", label: 'Cabezales y gabinetes 4x12" / 1x18"' },
  { icon: "mics", label: "Microfonía para batería y voces" },
  { icon: "live", label: "Monitoreo inalámbrico in-ear" },
  { icon: "instruments", label: "Guitarras, bajos y platillos en renta" },
  {
    icon: "acoustics",
    label: "Cajas directas, atriles, cableado e iluminación",
  },
];

export default function BacklinePage() {
  const heroItems = HERO_IDS.map((id) =>
    BACKLINE_ITEMS.find((item) => item.id === id),
  ).filter((item) => item !== undefined);

  return (
    <>
      {/* HERO: texto + collage de equipos */}
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 pt-[calc(6rem+env(safe-area-inset-top))] pb-16 sm:pb-24 border-b border-tolex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 text-smoke opacity-15"
        >
          <Rings
            variant="static"
            strokeWidth={0.25}
            className="absolute -right-[30vw] top-0 w-[max(120vw,120svh)] lg:w-[90vw]"
          />
        </div>

        <div className="relative max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 @container">
            {/* El tamaño también depende del ancho de la columna (cqi) para que
                «sonorización.» nunca se salga hacia las fotos. */}
            <h1 className="font-display-title text-[clamp(2.75rem,min(10vw,14.5cqi),6rem)] text-bone">
              backline & <span className="text-accent">sonorización.</span>
            </h1>
            <p className="mt-6 max-w-[52ch] text-base sm:text-lg text-bone">
              Sonorizamos por completo eventos, toquines y foros en Querétaro.
            </p>
            <p className="mt-2 max-w-[52ch] text-base sm:text-lg text-ash">
              Rentamos baterías, cabezales, gabinetes, combos, consolas
              digitales, microfonía y monitoreo inalámbrico:{" "}
              {BACKLINE_ITEMS.length} equipos listos para tu escenario.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button href={QUOTE_URL} external>
                Cotiza tu evento
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-2 sm:gap-3">
            {heroItems.map((item, i) => (
              <figure
                key={item.id}
                className={`relative overflow-hidden border border-tolex bg-ink ${
                  i === 0
                    ? "row-span-2"
                    : i === 3
                      ? "col-span-2 aspect-[16/7]"
                      : "aspect-[4/3]"
                }`}
              >
                <Image
                  src={item.cleanImage}
                  alt={item.name}
                  fill
                  priority={i === 0}
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover"
                />
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* QUÉ INCLUYE */}
      <section className="relative px-5 sm:px-8 lg:px-16 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-bone">
            todo para tu <span className="text-accent">escenario.</span>
          </h2>
          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-tolex">
            {INCLUDES.map((item) => (
              <li
                key={item.label}
                className="@container flex flex-col gap-5 p-6 border-r border-b border-tolex bg-ink-2/40"
              >
                <span className="inline-flex items-center justify-center w-12 h-12 border border-tolex bg-ink text-accent">
                  <StudioIcon name={item.icon} className="w-6 h-6" />
                </span>
                <span
                  className="font-display-title text-[clamp(1.25rem,11.5cqi,1.5rem)] text-bone"
                  style={{ lineHeight: 1.1 }}
                >
                  {item.label.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SectionArc />

      {/* CATÁLOGO COMPLETO */}
      <section className="relative px-5 sm:px-8 lg:px-16 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-bone">
            catálogo.
          </h2>
          <p className="mt-4 max-w-[60ch] text-base sm:text-lg text-ash">
            Toca una foto para verla en grande o cotiza cada equipo por
            WhatsApp.
          </p>
          <BacklineCatalog variant="full" />
        </div>
      </section>

      {/* CIERRE */}
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 pb-20 sm:pb-28">
        <div className="max-w-7xl mx-auto border border-tolex bg-ink-2 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 flex items-start gap-5">
            <span className="hidden sm:inline-flex items-center justify-center w-16 h-16 border border-tolex bg-ink text-accent shrink-0">
              <StudioIcon name="speaker" className="w-8 h-8" />
            </span>
            <div>
              <h2 className="font-display-title text-[clamp(2rem,6vw,3.5rem)] text-bone">
                ¿tienes un evento?
              </h2>
              <p className="mt-3 text-base sm:text-lg text-ash max-w-[52ch]">
                Cuéntanos fecha, lugar y qué necesitas: armamos el paquete y te
                mandamos la cotización.
              </p>
            </div>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <Button href={QUOTE_URL} external className="w-full sm:w-auto">
              Cotiza por WhatsApp
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
