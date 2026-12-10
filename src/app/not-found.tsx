import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { Rings } from "@/components/ui/Rings";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

export const metadata: Metadata = {
  title: "Página no encontrada",
  robots: { index: false, follow: true },
};

// Las URL que no existen caen aquí (fuera del grupo del sitio), así que la
// página trae su propio header y footer.
export default function NotFound() {
  return (
    <>
      <Header />
      <main id="contenido">
        <section className="relative overflow-hidden min-h-[70svh] flex items-center">
          <Rings
            variant="static"
            strokeWidth={0.35}
            className="pointer-events-none absolute -right-24 top-1/2 -translate-y-1/2 w-[90vw] max-w-[620px] text-smoke opacity-20"
          />
          <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-8 lg:px-12 pt-28 pb-20">
            <p className="font-mono-specs text-xs uppercase tracking-[0.16em] text-ash">Error 404</p>
            <h1 className="mt-3 font-display-title text-[clamp(2.75rem,9vw,6rem)] leading-[0.95] text-bone">
              aquí no hay <span className="text-accent">señal.</span>
            </h1>
            <p className="mt-5 max-w-xl text-bone">
              La página que buscas no existe o cambió de lugar. Revisa la dirección o regresa al
              inicio.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button href="/">Ir al inicio</Button>
              <Button href="/reservar" variant="secondary">
                Reserva tu ensayo
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
