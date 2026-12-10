import type { Metadata } from "next";
import Image from "next/image";
import { LiveSessionsGallery } from "@/components/site/LiveSessionsGallery";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { Button } from "@/components/ui/Button";
import { Rings } from "@/components/ui/Rings";
import { SectionArc } from "@/components/ui/SectionArc";
import { StudioIcon } from "@/components/ui/StudioIcon";
import { SOCIAL_LINKS } from "@/lib/constants";
import { buildServiceInquiryWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Ulular Live Sessions y 360°",
  description:
    "Producimos sesiones en vivo para bandas en Querétaro: te entregamos la sesión editada o en formato Live Session 360° interactivo. Fotografía para bandas. Cotiza por WhatsApp.",
  alternates: { canonical: "/live-sessions" },
  openGraph: {
    images: ["/opengraph-image"], url: "/live-sessions", title: "Ulular Live Sessions y 360° · Ulular Sala de Ensayo", description:
    "Producimos sesiones en vivo para bandas en Querétaro: te entregamos la sesión editada o en formato Live Session 360° interactivo. Fotografía para bandas. Cotiza por WhatsApp." },
};

const QUOTE_URL = buildServiceInquiryWhatsAppUrl(
  "Ulular Live Sessions (tradicional o 360°)",
);
const PHOTO_URL = buildServiceInquiryWhatsAppUrl("fotografía para bandas");
const YOUTUBE_360_URL = "https://www.youtube.com/watch?v=4qX6-GEswH8";

const FORMATS: {
  icon: "live" | "record" | "camera";
  title: string;
  detail: string;
}[] = [
  {
    icon: "live",
    title: "sesión editada",
    detail:
      "Te entregamos tu sesión en video ya editada, lista para tus redes.",
  },
  {
    icon: "record",
    title: "sesión interactiva 360°",
    detail:
      "Video 360° interactivo: quien lo ve gira la cámara alrededor de la banda.",
  },
  {
    icon: "camera",
    title: "fotografía para bandas",
    detail: "Sesión, cobertura de ensayo y press kit en alto contraste.",
  },
];

export default function LiveSessionsPage() {
  return (
    <>
      {/* HERO: texto + vista 360° de la sala */}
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
          <div className="lg:col-span-6">
            <h1 className="font-display-title text-[clamp(2.75rem,10vw,6rem)] text-bone">
              live sessions <span className="text-accent">& 360°.</span>
            </h1>
            <p className="mt-6 max-w-[52ch] text-base sm:text-lg text-bone">
              Producimos sesiones en vivo para bandas desde nuestra sala.
            </p>
            <p className="mt-2 max-w-[52ch] text-base sm:text-lg text-ash">
              Te entregamos tu sesión editada o en formato 360° interactivo,
              lista para tus redes.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button href={QUOTE_URL} external>
                Cotiza tu sesión
              </Button>
              <a
                href={SOCIAL_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Canal de YouTube de Ulular"
                title="Ver en YouTube"
                className="ulular-btn-3d inline-flex items-center justify-center w-12 h-12 border border-tolex bg-ink-2 hover:border-accent"
              >
                <BrandIcon network="youtube" className="w-5 h-5" />
              </a>
              <a
                href={SOCIAL_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram de Ulular"
                title="Ver en Instagram"
                className="ulular-btn-3d inline-flex items-center justify-center w-12 h-12 border border-tolex bg-ink-2 hover:border-accent"
              >
                <BrandIcon network="instagram" className="w-5 h-5" />
              </a>
            </div>
          </div>

          <a
            href={YOUTUBE_360_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Ver el recorrido 360° de la sala en YouTube"
            className="group lg:col-span-6 relative block border border-tolex bg-ink-2 p-2"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-ink">
              <Image
                src="/brand/sala-360-hd.jpg"
                alt="Vista panorámica de la sala de ensayo con batería, amplificadores y paneles acústicos"
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span
                  className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-ink/80 border border-bone text-bone text-lg sm:text-xl font-display-title group-hover:bg-accent group-hover:border-accent transition-colors"
                  style={{ borderRadius: "9999px" }}
                >
                  360°
                </span>
              </span>
            </div>
          </a>
        </div>
      </section>

      {/* FORMATOS */}
      <section className="relative px-5 sm:px-8 lg:px-16 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-bone">
            cómo te <span className="text-accent">grabamos.</span>
          </h2>
          <ul className="mt-10 grid grid-cols-1 md:grid-cols-3 border-t border-l border-tolex">
            {FORMATS.map((f) => (
              <li
                key={f.title}
                className="flex flex-col gap-5 p-6 sm:p-8 border-r border-b border-tolex bg-ink-2/40"
              >
                <span className="inline-flex items-center justify-center w-14 h-14 border border-tolex bg-ink text-accent">
                  <StudioIcon name={f.icon} className="w-7 h-7" />
                </span>
                <div>
                  <h3 className="font-display-title text-2xl sm:text-3xl text-bone">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-base text-ash">{f.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SectionArc />

      {/* SESIONES */}
      <section className="relative px-5 sm:px-8 lg:px-16 py-20 sm:py-24">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-bone mb-10">
            sesiones.
          </h2>
          <LiveSessionsGallery variant="full" />
        </div>
      </section>

      {/* CIERRE: video + foto */}
      <section className="relative overflow-hidden px-5 sm:px-8 lg:px-16 pb-20 sm:pb-28">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-px bg-tolex border border-tolex">
          <div className="bg-ink-2 p-6 sm:p-10 flex flex-col gap-6">
            <StudioIcon name="live" className="w-10 h-10 text-accent" />
            <h2 className="font-display-title text-[clamp(2rem,5vw,3rem)] text-bone">
              graba la sesión de tu banda.
            </h2>
            <Button href={QUOTE_URL} external className="self-start">
              Cotiza por WhatsApp
            </Button>
          </div>
          <div className="bg-ink-2 p-6 sm:p-10 flex flex-col gap-6">
            <StudioIcon name="camera" className="w-10 h-10 text-accent" />
            <h2 className="font-display-title text-[clamp(2rem,5vw,3rem)] text-bone">
              ¿solo fotos? también.
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                href={PHOTO_URL}
                external
                variant="secondary"
                icon={<BrandIcon network="whatsapp" className="w-4 h-4" />}
              >
                Agenda tu sesión de fotos
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
