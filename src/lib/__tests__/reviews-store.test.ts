import { describe, expect, it } from "vitest";
import {
  computeReviewStats,
  dedupeReviews,
  reviewRowToGoogleReview,
  sortReviewsByRatingAndRecency,
  type GoogleReview,
} from "../reviews-store";

describe("reviews-store", () => {
  it("ordena las reseñas primero de más estrellas a menos y luego de más reciente a más antigua", () => {
    const sample: GoogleReview[] = [
      {
        id: "r1",
        authorName: "Autor A",
        rating: 4,
        text: "Buena sala",
        publishedAt: "2026-10-20T12:00:00.000Z",
        relativeTimeLabel: "Hace 5 días",
        verifiedGoogle: true,
      },
      {
        id: "r2",
        authorName: "Autor B",
        rating: 5,
        text: "Excelente",
        publishedAt: "2026-09-01T12:00:00.000Z",
        relativeTimeLabel: "Hace 1 mes",
        verifiedGoogle: true,
      },
      {
        id: "r3",
        authorName: "Autor C",
        rating: 5,
        text: "Increíble sonido",
        publishedAt: "2026-10-25T12:00:00.000Z",
        relativeTimeLabel: "Hace 2 días",
        verifiedGoogle: true,
      },
    ];

    const sorted = sortReviewsByRatingAndRecency(sample);
    expect(sorted.map((r) => r.id)).toEqual(["r3", "r2", "r1"]);
  });

  it("calcula el promedio y conteo de 5 estrellas correctamente", () => {
    const base = { relativeTimeLabel: "", publishedAt: "2026-10-01", verifiedGoogle: true };
    const stats = computeReviewStats([
      { ...base, id: "a", authorName: "A", rating: 5, text: "x" },
      { ...base, id: "b", authorName: "B", rating: 5, text: "y" },
      { ...base, id: "c", authorName: "C", rating: 4, text: "z" },
    ]);
    expect(stats.totalReviews).toBe(3);
    expect(stats.fiveStarCount).toBe(2);
    expect(stats.averageRating).toBe(4.7);
  });

  it("sin reseñas no inventa un promedio", () => {
    expect(computeReviewStats([]).averageRating).toBe(0);
  });

  it("convierte una fila de la BD y descarta repetidas", () => {
    const r = reviewRowToGoogleReview({
      id: "1",
      author_name: "Ana",
      author_role: null,
      rating: 7,
      body: "Muy buena sala",
      published_at: "2026-11-01",
      relative_time_label: null,
      source_url: null,
    });
    expect(r.rating).toBe(5);
    expect(dedupeReviews([r, { ...r, id: "2" }])).toHaveLength(1);
  });
});
