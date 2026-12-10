"use client";

import { useEffect, useMemo, useState } from "react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { SOCIAL_LINKS } from "@/lib/constants";
import { loadStoredSocialLinks } from "@/lib/events-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  computeReviewStats,
  loadStoredGoogleReviews,
  sortReviewsByRatingAndRecency,
  type GoogleReview,
  type ReviewsPayload,
} from "@/lib/reviews-store";

/**
 * Reseñas reales: en vivo de Google (si el servidor tiene la clave de Maps)
 * más las que la sala copia a mano desde Google Maps. Sin reseñas, invita a
 * leerlas directamente en Google Maps (nunca muestra reseñas de ejemplo).
 */
export function GoogleReviewsSection() {
  const [reviews, setReviews] = useState<GoogleReview[]>([]);
  const [live, setLive] = useState<{ rating?: number; total?: number } | null>(
    null,
  );
  const [loaded, setLoaded] = useState(false);
  // Los enlaces guardados se leen después de montar (evita diferencias de hidratación).
  const [links, setLinks] = useState(SOCIAL_LINKS);
  const [filterFiveStarsOnly, setFilterFiveStarsOnly] = useState(false);

  useEffect(() => {
    const sync = () => {
      setLinks(loadStoredSocialLinks());
      if (!isSupabaseConfigured()) {
        setReviews(loadStoredGoogleReviews());
        setLoaded(true);
        return;
      }
      fetch("/api/reviews/google")
        .then((r) => r.json() as Promise<ReviewsPayload>)
        .then((data) => {
          setReviews(
            sortReviewsByRatingAndRecency(
              Array.isArray(data.reviews) ? data.reviews : [],
            ),
          );
          setLive(
            data.mode === "live"
              ? { rating: data.liveRating, total: data.liveTotalRatings }
              : null,
          );
        })
        .catch(() => {})
        .finally(() => setLoaded(true));
    };
    sync();
    window.addEventListener("ulular-reviews-updated", sync);
    window.addEventListener("ulular-settings-updated", sync);
    return () => {
      window.removeEventListener("ulular-reviews-updated", sync);
      window.removeEventListener("ulular-settings-updated", sync);
    };
  }, []);

  const sortedReviews = useMemo(() => {
    const base = sortReviewsByRatingAndRecency(reviews);
    return filterFiveStarsOnly ? base.filter((r) => r.rating === 5) : base;
  }, [reviews, filterFiveStarsOnly]);

  const stats = useMemo(() => computeReviewStats(reviews), [reviews]);
  const mapsUrl = links.maps;
  const writeReviewUrl = links.mapsReview || links.maps;
  const hasReviews = reviews.length > 0;
  const rating = live?.rating ?? stats.averageRating;
  const ratingLabel = live?.total
    ? `Calificación en Google · ${live.total} reseñas`
    : `Promedio de ${stats.totalReviews} ${stats.totalReviews === 1 ? "reseña" : "reseñas"} de Google Maps`;

  return (
    <section
      id="resenas"
      className="relative overflow-hidden px-5 sm:px-8 lg:px-16 py-20 sm:py-28 border-t border-tolex"
    >
      <div className="max-w-7xl mx-auto">
        {/* Encabezado arquitectónico */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-10">
          <div className="lg:col-span-7">
            <h2 className="font-display-title text-[clamp(2.5rem,6.5vw,4.5rem)] text-bone">
              reseñas.
            </h2>
          </div>

          <div className="lg:col-span-5 border-l-2 border-accent pl-5 flex flex-col justify-between gap-3">
            <p className="text-sm sm:text-base text-ash">
              Reseñas reales de músicos y proyectos que ensayan y graban en
              Ulular Sala de Ensayo.
            </p>
          </div>
        </div>

        {/* Barra de resumen de calificación + Acciones directas a Google Maps */}
        <div className="border border-tolex bg-ink-2 p-5 sm:p-7 mb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 flex items-center gap-5">
            <div className="w-16 h-16 border border-tolex bg-ink flex flex-col items-center justify-center shrink-0">
              <BrandIcon network="maps" className="w-7 h-7" />
              <span className="font-mono-specs text-[9px] text-ash uppercase mt-1">
                MAPS
              </span>
            </div>
            {hasReviews ? (
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display-title text-4xl sm:text-5xl text-bone">
                    {rating.toFixed(1)}
                  </span>
                  <div
                    className="flex items-center gap-1"
                    aria-label={`${rating.toFixed(1)} de 5 estrellas`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        aria-hidden="true"
                        className={`text-lg leading-none ${star <= Math.round(rating) ? "text-accent" : "text-tolex"}`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                </div>
                <p className="font-mono-specs text-xs text-ash mt-1">
                  {ratingLabel}
                </p>
              </div>
            ) : (
              <p className="text-sm text-bone max-w-sm">
                {loaded
                  ? "Lee lo que dicen de nosotros las bandas que ensayan aquí, directo en Google Maps."
                  : "Cargando reseñas…"}
              </p>
            )}
          </div>

          {/* Filtros y botones a Google Maps */}
          <div className="lg:col-span-7 flex flex-wrap items-center lg:justify-end gap-2.5">
            {hasReviews && (
              <>
                <button
                  type="button"
                  onClick={() => setFilterFiveStarsOnly(false)}
                  aria-pressed={!filterFiveStarsOnly}
                  className={`ulular-chip px-3.5 py-2.5 border font-mono-specs text-xs uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    !filterFiveStarsOnly
                      ? "border-accent bg-accent-fill text-accent-contrast font-bold"
                      : "border-tolex bg-ink text-ash hover:text-bone"
                  }`}
                >
                  Todas ({reviews.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterFiveStarsOnly(true)}
                  aria-pressed={filterFiveStarsOnly}
                  className={`ulular-chip px-3.5 py-2.5 border font-mono-specs text-xs uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    filterFiveStarsOnly
                      ? "border-accent bg-accent-fill text-accent-contrast font-bold"
                      : "border-tolex bg-ink text-ash hover:text-bone"
                  }`}
                >
                  Solo 5 ★ ({stats.fiveStarCount})
                </button>
              </>
            )}

            {!hasReviews && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ulular-btn--small inline-flex items-center gap-2.5 min-h-[48px] border border-tolex bg-ink px-4 py-3 font-mono-specs text-xs uppercase tracking-[0.12em] text-bone hover:border-bone transition-colors"
              >
                <BrandIcon network="maps" className="w-4 h-4" />
                <span>Ver reseñas en Google Maps</span>
              </a>
            )}

            <a
              href={writeReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ulular-btn--secondary inline-flex items-center gap-2.5 min-h-[48px] border border-accent bg-accent-soft px-4 py-3 font-mono-specs text-xs uppercase tracking-[0.12em] text-bone hover:bg-accent-fill hover:text-accent-contrast transition-colors"
            >
              <BrandIcon network="maps" className="w-4 h-4" />
              <span>Dejar reseña en Google Maps</span>
            </a>
          </div>
        </div>

        {/* Retícula arquitectónica de reseñas (ordenadas por estrellas desc y fecha desc) */}
        {hasReviews && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-tolex">
            {sortedReviews.map((review, index) => {
              const initials = review.authorName
                .split(" ")
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() ?? "")
                .join("");

              return (
                <article
                  key={review.id}
                  className="border-r border-b border-tolex bg-ink-2/60 hover:bg-ink-2 p-6 flex flex-col justify-between gap-5 transition-colors"
                >
                  <div>
                    {/* Cabecera de la reseña: Estrellas + Fecha relativa */}
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-tolex/70">
                      <div
                        className="flex items-center gap-1"
                        aria-label={`Calificación: ${review.rating} de 5 estrellas`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <span
                            key={s}
                            className={`text-sm leading-none ${
                              s <= review.rating ? "text-accent" : "text-tolex"
                            }`}
                          >
                            ★
                          </span>
                        ))}
                        <span className="font-mono-specs text-xs text-bone ml-1.5 font-bold">
                          {review.rating}.0
                        </span>
                      </div>

                      <span className="font-mono-specs text-[0.68rem] text-ash">
                        {review.relativeTimeLabel}
                      </span>
                    </div>

                    {/* Comentario */}
                    <p className="text-sm text-bone leading-relaxed mt-4">
                      “{review.text}”
                    </p>
                  </div>

                  {/* Pie de autor + enlace a Google Maps */}
                  <div className="pt-4 border-t border-tolex/60 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 border border-accent/60 bg-ink flex items-center justify-center font-mono-specs text-xs font-bold text-accent shrink-0">
                        {initials || "UL"}
                      </div>
                      <div className="min-w-0">
                        <p className="font-label-caps text-xs text-bone truncate">
                          {review.authorName}
                        </p>
                        <p className="font-mono-specs text-[0.65rem] text-ash truncate">
                          {review.authorRole || "Google Maps"}
                        </p>
                      </div>
                    </div>

                    <a
                      href={review.sourceUrl || mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ver reseña #${index + 1} en Google Maps`}
                      title="Ver en Google Maps"
                      className="inline-flex items-center gap-1 font-mono-specs text-[0.65rem] text-ash hover:text-accent shrink-0"
                    >
                      <BrandIcon network="maps" className="w-3.5 h-3.5" />
                      <span>↗</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
