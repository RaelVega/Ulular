/**
 * Reseñas de Google Maps.
 *
 * Solo se muestran reseñas REALES: las que trae la API de Google Places (si
 * hay GOOGLE_MAPS_API_KEY en el servidor) y las que la administración copia a
 * mano de Google Maps (tabla `reviews`, migración 0007). Nunca hay reseñas de
 * ejemplo: si no hay ninguna, el sitio invita a leerlas en Google Maps.
 */
export interface GoogleReview {
  id: string;
  authorName: string;
  authorRole?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  /** Fecha ISO (YYYY-MM-DD o ISO completa) para ordenar de más reciente a más antigua */
  publishedAt: string;
  /** Etiqueta legible (ej. "Hace 2 semanas", "Octubre 2026") */
  relativeTimeLabel: string;
  sourceUrl?: string;
  verifiedGoogle: boolean;
}

/** Fila de la tabla `reviews` (migración 0007). */
export interface ReviewRow {
  id: string;
  author_name: string;
  author_role: string | null;
  rating: number;
  body: string;
  published_at: string;
  relative_time_label: string | null;
  source_url: string | null;
}

/** Respuesta pública de /api/reviews/google. */
export interface ReviewsPayload {
  /** live = Google Places en vivo (+ manuales); manual = solo las cargadas por la sala. */
  mode: "live" | "manual";
  reviews: GoogleReview[];
  /** Calificación y total reales de Google (solo en modo live). */
  liveRating?: number;
  liveTotalRatings?: number;
  mapsUrl?: string;
}

export const REVIEW_AUTHOR_MAX = 80;
export const REVIEW_TEXT_MAX = 1500;

export function reviewRowToGoogleReview(row: ReviewRow): GoogleReview {
  const rating = Math.min(5, Math.max(1, Math.round(row.rating))) as GoogleReview["rating"];
  return {
    id: row.id,
    authorName: row.author_name,
    authorRole: row.author_role ?? "Reseña en Google Maps",
    rating,
    text: row.body,
    publishedAt: row.published_at,
    relativeTimeLabel: row.relative_time_label ?? "",
    sourceUrl: row.source_url ?? undefined,
    verifiedGoogle: true,
  };
}

/** Une reseñas de varias fuentes sin repetir (mismo autor y mismo inicio de texto). */
export function dedupeReviews(reviews: readonly GoogleReview[]): GoogleReview[] {
  const seen = new Set<string>();
  return reviews.filter((item) => {
    const key = `${item.authorName.trim().toLowerCase()}-${item.text.slice(0, 32).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Ordena las reseñas primero de MÁS estrellas a MENOS estrellas (5 ★ -> 1 ★),
 * y en caso de empate de estrellas, de la MÁS RECIENTE a la más antigua.
 */
export function sortReviewsByRatingAndRecency(
  reviews: readonly GoogleReview[],
): GoogleReview[] {
  return [...reviews].sort((a, b) => {
    if (b.rating !== a.rating) {
      return b.rating - a.rating;
    }
    const timeA = Date.parse(a.publishedAt) || 0;
    const timeB = Date.parse(b.publishedAt) || 0;
    return timeB - timeA;
  });
}

export function computeReviewStats(reviews: readonly GoogleReview[]) {
  const total = reviews.length;
  if (total === 0) {
    return {
      averageRating: 0,
      totalReviews: 0,
      fiveStarCount: 0,
      fourStarCount: 0,
    };
  }
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  const averageRating = Number((sum / total).toFixed(1));
  const fiveStarCount = reviews.filter((r) => r.rating === 5).length;
  const fourStarCount = reviews.filter((r) => r.rating === 4).length;

  return {
    averageRating,
    totalReviews: total,
    fiveStarCount,
    fourStarCount,
  };
}

// ─── Modo demo (sin Supabase): reseñas en el localStorage de este navegador ──

const REVIEWS_STORAGE_KEY = "ulular_google_reviews_v2";

export function loadStoredGoogleReviews(): GoogleReview[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as GoogleReview[]) : [];
    return Array.isArray(parsed) ? sortReviewsByRatingAndRecency(parsed) : [];
  } catch {
    return [];
  }
}

export function saveStoredGoogleReviews(reviews: GoogleReview[]): void {
  if (typeof window === "undefined") return;
  const sorted = sortReviewsByRatingAndRecency(reviews);
  window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(sorted));
  window.dispatchEvent(new Event("ulular-reviews-updated"));
}
