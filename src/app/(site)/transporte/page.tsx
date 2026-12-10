import type { Metadata } from "next";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Rings } from "@/components/ui/Rings";
import { SectionArc } from "@/components/ui/SectionArc";
import { StudioIcon, type StudioIconName } from "@/components/ui/StudioIcon";
import { TRANSPORT_WHATSAPP_DISPLAY } from "@/lib/constants";
import { buildTransportQuoteWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Transporte de equipo de audio",
  description:
    "Movemos tu equipo de audio en Querétaro y alrededores: amplificadores, consolas, bocinas e instrumentos en camioneta de caja cerrada. Servicio local y foráneo. Cotiza por WhatsApp.",
  alternates: { canonical: "/transporte" },
  openGraph: {
    images: ["/opengraph-image"], url: "/transporte", title: "Transporte de equipo de audio · Ulular Sala de Ensayo", description:
    "Movemos tu equipo de audio en Querétaro y alrededores: amplificadores, consolas, bocinas e instrumentos en camioneta de caja cerrada. Servicio local y foráneo. Cotiza por WhatsApp." },
};

const QUOTE_URL = buildTransportQuoteWhatsAppUrl();

const CARGO: { icon: StudioIconName; label: string; detail: string }[] = [
  {
    icon: "amps",
    label: "Amplificadores",
    detail: "Cabezales, gabinetes y combos.",
  },
  {
    icon: "mics",
    label: "Micrófonos",
    detail: "Con sus estuches y accesorios.",
  },
  {
    icon: "pa",
    label: "Consolas y racks",
    detail: "Mezcladoras, racks y periféricos.",
  },
  {
    icon: "drums",
    label: "Equipo para bandas",
    detail: "El backline completo de tu proyecto.",
  },
  {
    icon: "speaker",
    label: "Bocinas y equipo de sonido",
    detail: "PA, monitores y subwoofers.",
  },
  {
    icon: "instruments",
    label: "Instrumentos musicales",
    detail: "Batería, teclados, guitarras y bajos.",
  },
];

const USE_CASES = [
  "Ensayos",
  "Presentaciones",
  "Eventos",
  "Traslados entre estudios",
] as const;

const PROMISES: { title: string; detail: string }[] = [
  {
    title: "servicio puntual",
    detail: "Llegamos a la hora que quedamos.",
  },
  {
    title: "trato directo",
    detail: "Hablas con quien mueve tu equipo, sin intermediarios.",
  },
  {
    title: "tu equipo, seguro",
    detail: "Caja cerrada y cuidado en cada carga y descarga.",
  },
];

const PHOTOS: { src: string; width: number; height: number; alt: string }[] = [
  {
    src: "/transporte/caja-trasera.jpg",
    width: 818,
    height: 530,
    alt: "Camioneta blanca con las puertas traseras abiertas y la caja de carga vacía",
  },
  {
    src: "/transporte/caja-lateral.jpg",
    width: 598,
    height: 530,
    alt: "Puerta lateral abierta de la camioneta mostrando la caja de carga cerrada",
  },
  {
    src: "/transporte/canastilla.jpg",
    width: 730,
    height: 534,
    alt: "Canastilla metálica sobre el techo de la camioneta",
  },
];

const SERVICE_FACTS: { icon: StudioIconName | "whatsapp"; label: string }[] = [
  { icon: "pin", label: "Querétaro y alrededores" },
  { icon: "truck", label: "Servicio local y foráneo" },
  { icon: "whatsapp", label: "Cotizaciones por mensaje" },
];

/** Ícono de WhatsApp monocromo (DESIGN.md §7: nunca el verde). */
function WhatsAppGlyph({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      fill="currentColor"
      className={`shrink-0 ${className}`}
    >
      <path d="M16.1 4.5C9.8 4.5 4.7 9.6 4.7 15.9c0 2 .5 4 1.5 5.7L4.6 27.5l6-1.6c1.7.9 3.5 1.4 5.5 1.4 6.3 0 11.4-5.1 11.4-11.4S22.4 4.5 16.1 4.5Zm0 20.8c-1.7 0-3.4-.5-4.9-1.3l-.4-.2-3.6.9.9-3.5-.2-.4a9.4 9.4 0 1 1 8.2 4.5Zm5.2-7c-.3-.1-1.7-.8-1.9-.9-.3-.1-.4-.1-.6.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.8-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.8-2c-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s1 2.6 1.1 2.7c.1.2 1.9 2.9 4.6 4.1 2.3.9 2.7.7 3.2.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3Z" />
    </svg>
  );
}

function QuoteButton({ className = "" }: { className?: string }) {
  return (
    <Button
      href={QUOTE_URL}
      icon={<WhatsAppGlyph />}
      aria-label={`Cotiza por WhatsApp al ${TRANSPORT_WHATSAPP_DISPLAY}`}
      className={className}
    >
      Cotiza por WhatsApp
    </Button>
  );
}

export default function TransportePage() {
  return (
    <>
      {/* HERO: pregunta del flyer + foto de la camioneta cargada */}
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 pt-[calc(6rem+env(safe-area-inset-top))] pb-16 sm:pb-24 border-b border-tolex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 text-smoke opacity-15"
        >
          <Rings
            variant="static"
            strokeWidth={0.25}
            className="absolute -left-[30vw] top-0 w-[max(120vw,120svh)] lg:w-[90vw]"
          />
        </div>

        <div className="relative max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 @container">
            <h1 className="font-display-title text-[clamp(2.75rem,min(11vw,18cqi),6.5rem)] text-bone">
              transporte de equipo de audio.
            </h1>
            <p
              className="mt-6 max-w-[34ch] font-display-title text-[clamp(1.6rem,4vw,2.4rem)] text-bone"
              style={{ lineHeight: 1.1 }}
            >
              ¿tienes equipo de audio y no tienes cómo transportarlo?{" "}
              <span className="text-accent">¡nosotros te ayudamos!</span>
            </p>
            <p className="mt-5 max-w-[52ch] text-base sm:text-lg text-ash">
              Servicio de transporte para músicos, bandas, sonidistas y empresas
              de audio.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <QuoteButton className="w-full sm:w-auto" />
              <p className="text-lg text-ash text-center sm:text-left">
                {TRANSPORT_WHATSAPP_DISPLAY}
              </p>
            </div>
          </div>

          <figure className="lg:col-span-5 w-full max-w-[520px] mx-auto lg:mx-0 lg:justify-self-end border border-tolex bg-ink-2 p-2">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-ink">
              <Image
                src="/transporte/camioneta-cargada.jpg"
                alt="Caja de la camioneta cargada con flight cases, una consola, una bocina y cable enrollado"
                width={520}
                height={650}
                priority
                sizes="(min-width: 560px) 520px, 100vw"
                className="h-full w-full object-cover grayscale"
              />
            </div>
          </figure>
        </div>
      </section>

      {/* QUÉ TRANSPORTAMOS */}
      <section className="relative px-5 sm:px-8 lg:px-16 py-20 sm:py-28">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-bone">
            qué transportamos.
          </h2>

          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-tolex">
            {CARGO.map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-5 p-6 sm:p-8 border-r border-b border-tolex bg-ink-2/40"
              >
                <span className="inline-flex items-center justify-center w-12 h-12 border border-tolex bg-ink text-bone shrink-0">
                  <StudioIcon name={item.icon} className="w-6 h-6" />
                </span>
                <div className="flex-1 min-w-0 @container">
                  <h3
                    className="font-display-title text-[clamp(1.25rem,13cqi,1.875rem)] text-bone"
                    style={{ lineHeight: 1 }}
                  >
                    {item.label.toLowerCase()}
                  </h3>
                  <p className="text-base text-ash mt-2">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SectionArc />

      {/* CÓMO LO TRANSPORTAMOS: caja cerrada + datos del servicio + fotos */}
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 py-20 sm:py-28 bg-ink-2 border-y border-tolex">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6">
              <p
                className="font-display-title text-[clamp(1.6rem,4vw,2.4rem)] text-bone max-w-[24ch]"
                style={{ lineHeight: 1.1 }}
              >
                Transportamos tu equipo en camioneta de caja cerrada, con
                atención especial a su manejo y acomodo.
              </p>
              <p className="mt-3 text-base sm:text-lg text-ash max-w-[46ch]">
                Cargamos, acomodamos y aseguramos cada pieza para que llegue
                igual que salió.
              </p>
            </div>

            <ul className="lg:col-span-6 flex flex-col border-t border-tolex">
              {SERVICE_FACTS.map((fact) => (
                <li
                  key={fact.label}
                  className="flex items-center gap-5 py-5 border-b border-tolex"
                >
                  {fact.icon === "whatsapp" ? (
                    <WhatsAppGlyph className="w-7 h-7 text-bone" />
                  ) : (
                    <StudioIcon
                      name={fact.icon}
                      className="w-7 h-7 text-bone"
                    />
                  )}
                  <span className="font-display-title text-2xl sm:text-3xl text-bone">
                    {fact.label.toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 max-w-[34rem] sm:max-w-none mx-auto">
            {PHOTOS.map((photo) => (
              <figure
                key={photo.src}
                className="border border-tolex bg-ink p-2"
              >
                <div className="relative w-full aspect-[4/3] overflow-hidden bg-ink">
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    width={photo.width}
                    height={photo.height}
                    loading="lazy"
                    sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                    className="h-full w-full object-cover grayscale"
                  />
                </div>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* IDEAL PARA: sección invertida */}
      <section className="bg-bone text-ink px-5 sm:px-8 lg:px-16 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-ink">
            ideal para…
          </h2>
          <ul className="mt-6 flex flex-col">
            {USE_CASES.map((useCase) => (
              <li
                key={useCase}
                className="font-display-title text-[clamp(2rem,8vw,5rem)] py-2 border-b border-ink/20"
              >
                {useCase.toLowerCase()}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* PROMESAS + CTA FINAL */}
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 py-20 sm:py-28">
        <div className="max-w-7xl mx-auto">
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-px bg-tolex border border-tolex">
            {PROMISES.map((promise) => (
              <li key={promise.title} className="bg-ink p-6 sm:p-8">
                <h3 className="font-display-title text-2xl sm:text-3xl text-bone">
                  {promise.title}
                </h3>
                <p className="text-base text-ash mt-3">{promise.detail}</p>
              </li>
            ))}
          </ul>

          <div className="mt-14 border border-tolex bg-ink-2 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <h2 className="font-display-title text-[clamp(2rem,6vw,3.75rem)] text-bone">
                tu equipo merece un traslado cuidadoso.
              </h2>
              <p className="mt-4 text-base sm:text-lg text-ash max-w-[52ch]">
                Mándanos mensaje con el origen, el destino, la fecha y qué
                equipo vamos a mover. Te respondemos con la cotización.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col items-stretch sm:items-start lg:items-end gap-4">
              <QuoteButton className="w-full sm:w-auto !px-5" />
              <p className="text-lg text-ash text-center sm:text-left lg:text-right">
                {TRANSPORT_WHATSAPP_DISPLAY}
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
