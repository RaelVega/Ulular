"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useDialogKeys } from "@/components/ui/useDialogKeys";
import {
  BACKLINE_CATEGORIES,
  BACKLINE_ITEMS,
  type BacklineCategory,
  type BacklineItem,
} from "@/lib/backline-catalog";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { Button } from "@/components/ui/Button";
import { StudioIcon, type StudioIconName } from "@/components/ui/StudioIcon";
import { WHATSAPP_NUMBER } from "@/lib/constants";

/** Equipos que se muestran en la vista previa del inicio (uno por categoría + un gabinete). */
const PREVIEW_IDS = [
  "bateria-pearl-forum",
  "amp-fender-frontman-100w",
  "gabinete-marshall-4x12",
  "amp-fender-rumble-500w",
  "mezcladora-behringer-xenyx-x2442",
];

/** Íconos de cada categoría para la tarjeta de resumen del inicio. */
const CATEGORY_ICON: Record<
  Exclude<BacklineCategory, "todos">,
  StudioIconName
> = {
  baterias: "drums",
  guitarra: "amps",
  "cabezales-gabinetes": "speaker",
  bajo: "instruments",
  "audio-monitoreo": "pa",
};

export interface BacklineCatalogProps {
  /**
   * `preview` (inicio): 6 equipos sin filtros + enlace a /backline.
   * `full` (página /backline): catálogo completo con filtros por categoría.
   */
  variant?: "preview" | "full";
}

export function BacklineCatalog({ variant = "full" }: BacklineCatalogProps) {
  const isPreview = variant === "preview";
  const [activeCategory, setActiveCategory] =
    useState<BacklineCategory>("todos");
  const [selectedItem, setSelectedItem] = useState<BacklineItem | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogKeys(selectedItem !== null, () => setSelectedItem(null), modalRef, closeRef);

  const filteredItems = isPreview
    ? BACKLINE_ITEMS.filter((item) => PREVIEW_IDS.includes(item.id))
    : activeCategory === "todos"
      ? BACKLINE_ITEMS
      : BACKLINE_ITEMS.filter((item) => item.category === activeCategory);

  return (
    <div
      id="backline"
      className={isPreview ? "mt-16 border-t border-tolex pt-12" : ""}
    >
      {/* Encabezado del catálogo (solo en la vista previa; /backline tiene su propio hero) */}
      {isPreview && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 className="font-display-title text-[clamp(2rem,5vw,3.5rem)] text-bone">
              catálogo de <span className="text-accent">backline.</span>
            </h3>
            <p className="mt-2 max-w-[68ch] text-sm text-ash">
              Sonorizamos por completo eventos en vivo en Querétaro: renta de
              baterías, amplificadores, cabezales, gabinetes, consolas
              digitales, microfonía, cajas directas, monitoreo inalámbrico e
              instrumentos.
            </p>
          </div>

          <Button
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
              "Hola Ulular, me interesa cotizar un paquete de backline o sonorización completa para un evento.",
            )}`}
            variant="secondary"
            icon={<BrandIcon network="whatsapp" className="w-4 h-4" />}
            className="self-start lg:self-auto shrink-0"
          >
            Cotizar paquete o evento completo
          </Button>
        </div>
      )}

      {/* Filtros por categoría (solo en el catálogo completo) */}
      {!isPreview && (
        <div
          className="mt-7 flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Categorías de backline"
        >
          {BACKLINE_CATEGORIES.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`ulular-chip px-3.5 py-2 font-mono-specs text-xs tracking-[0.1em] uppercase cursor-pointer transition-colors border ${
                  active
                    ? "border-accent bg-accent-fill text-accent-contrast font-semibold"
                    : "border-tolex bg-ink-2/50 text-ash hover:border-smoke hover:text-bone"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Matriz arquitectónica con fotografías originales sin marco */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-tolex">
        {filteredItems.map((item) => {
          const waText = encodeURIComponent(
            `Hola Ulular, me interesa cotizar en renta de backline: ${item.name} (${item.subtitle}).`,
          );

          return (
            <article
              key={item.id}
              className="group flex flex-col justify-between border-r border-b border-tolex bg-ink-2/30 p-5 sm:p-6 transition-colors hover:bg-ink-2"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-specs text-[11px] tracking-[0.14em] uppercase text-accent">
                    {item.categoryLabel}
                  </span>
                </div>

                <h3 className="mt-1.5 font-display-title text-2xl text-bone leading-tight">
                  {item.name.toLowerCase()}
                </h3>
                <p className="mt-1 font-mono-specs text-xs text-ash">
                  {item.subtitle}
                </p>

                {/* Fotografía original sin marco */}
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  aria-label={`Ampliar fotografía de ${item.name}`}
                  className="relative mt-4 block w-full overflow-hidden border border-tolex bg-ink cursor-pointer"
                >
                  <div
                    className={`relative w-full overflow-hidden ${
                      item.aspect === "tall"
                        ? "aspect-[4/4.5]"
                        : "aspect-[4/3.2]"
                    }`}
                  >
                    <Image
                      src={item.cleanImage}
                      alt={item.name}
                      fill
                      sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                      className={`transition-transform duration-500 group-hover:scale-[1.03] ${
                        item.aspect === "tall"
                          ? "object-contain bg-black/40"
                          : "object-cover"
                      }`}
                    />
                  </div>
                  <span className="absolute bottom-2 right-2 bg-ink/90 border border-tolex px-2 py-1 font-mono-specs text-[10px] tracking-[0.12em] uppercase text-bone group-hover:border-accent group-hover:text-accent transition-colors">
                    Ampliar +
                  </span>
                </button>

                {/* Especificaciones técnicas */}
                <ul className="mt-4 space-y-1.5 border-t border-tolex pt-3.5 text-xs text-ash">
                  {item.specs.map((spec) => (
                    <li key={spec} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-accent"
                        aria-hidden="true"
                      />
                      <span className="text-bone/90">{spec}</span>
                    </li>
                  ))}
                </ul>

                {item.note ? (
                  <p className="mt-2.5 font-mono-specs text-[11px] text-ash italic">
                    {item.note}
                  </p>
                ) : null}
              </div>

              <div className="mt-5 pt-3 border-t border-tolex flex items-center justify-between gap-3">
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ulular-link-arrow group/link inline-flex items-center gap-2 py-1 font-mono-specs text-xs tracking-[0.12em] uppercase text-bone hover:text-accent transition-colors"
                >
                  <span className="underline decoration-tolex underline-offset-4 group-hover/link:decoration-accent">
                    Cotizar este equipo
                  </span>
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
                  >
                    ↗
                  </span>
                </a>
              </div>
            </article>
          );
        })}

        {/* Resumen de todo el catálogo: ocupa una celda de la cuadrícula */}
        {isPreview && (
          <Link
            href="/backline"
            className="group flex flex-col justify-between gap-8 border-r border-b border-tolex bg-ink-2 p-5 sm:p-6 hover:bg-ink-3 transition-colors"
          >
            <div>
              <h3 className="font-display-title text-2xl sm:text-3xl text-bone">
                todo el catálogo.
              </h3>
              <p className="mt-2 text-sm text-ash">
                {BACKLINE_ITEMS.length} equipos en renta, además de cajas
                directas, atriles, cableado e iluminación.
              </p>
              <ul className="mt-6 flex flex-col border-t border-tolex">
                {BACKLINE_CATEGORIES.filter((c) => c.id !== "todos").map(
                  (cat) => {
                    const count = BACKLINE_ITEMS.filter(
                      (item) => item.category === cat.id,
                    ).length;
                    return (
                      <li
                        key={cat.id}
                        className="flex items-center gap-3 py-3 border-b border-tolex"
                      >
                        <StudioIcon
                          name={
                            CATEGORY_ICON[
                              cat.id as Exclude<BacklineCategory, "todos">
                            ]
                          }
                          className="w-5 h-5 text-accent"
                        />
                        <span className="flex-1 text-base text-bone">
                          {cat.label.replace(/\s*\(\d+\)$/, "")}
                        </span>
                        <span className="font-mono-specs text-sm text-ash">
                          {count}
                        </span>
                      </li>
                    );
                  },
                )}
              </ul>
            </div>
            <span className="inline-flex items-center justify-between gap-4 border border-tolex bg-ink px-5 py-4 text-bone group-hover:border-accent transition-colors">
              <span className="font-display-title text-xl sm:text-2xl">
                ver catálogo completo
              </span>
              <span
                aria-hidden="true"
                className="text-xl text-accent transition-transform group-hover:translate-x-1"
              >
                →
              </span>
            </span>
          </Link>
        )}
      </div>

      {/* Modal de vista ampliada */}
      {selectedItem ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.name}
          ref={modalRef}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-tolex bg-ink-2 p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tolex pb-4">
              <div>
                <p className="font-mono-specs text-xs uppercase tracking-[0.15em] text-accent">
                  {selectedItem.categoryLabel}
                </p>
                <h3 className="font-display-title text-2xl sm:text-3xl text-bone mt-0.5">
                  {selectedItem.name.toLowerCase()}
                </h3>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setSelectedItem(null)}
                className="ulular-btn--small border border-tolex bg-ink px-3 py-1.5 font-mono-specs text-xs uppercase tracking-[0.12em] text-bone hover:border-accent cursor-pointer"
              >
                Cerrar ✕
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-7 bg-black/70 border border-tolex p-2 flex items-center justify-center">
                <Image
                  src={selectedItem.cleanImage}
                  alt={selectedItem.name}
                  width={1200}
                  height={1200}
                  sizes="(min-width: 768px) 700px, 100vw"
                  className="h-auto max-h-[62vh] w-auto object-contain"
                />
              </div>
              <div className="md:col-span-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="font-mono-specs text-xs uppercase tracking-[0.14em] text-ash">
                    Especificaciones técnicas
                  </p>
                  <p className="mt-1 font-mono-specs text-sm text-accent">
                    {selectedItem.subtitle}
                  </p>
                  <ul className="mt-4 space-y-2 border-t border-tolex pt-4 text-sm text-bone">
                    {selectedItem.specs.map((spec) => (
                      <li key={spec} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-accent" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                  {selectedItem.note ? (
                    <p className="mt-3 font-mono-specs text-xs text-ash italic">
                      {selectedItem.note}
                    </p>
                  ) : null}
                </div>

                <Button
                  href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                    `Hola Ulular, me interesa cotizar en renta de backline: ${selectedItem.name} (${selectedItem.subtitle}).`,
                  )}`}
                  className="w-full"
                >
                  Cotizar por WhatsApp
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
