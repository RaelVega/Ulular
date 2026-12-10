import { NextResponse } from "next/server";
import { SOCIAL_LINKS } from "@/lib/constants";
import {
  dedupeReviews,
  reviewRowToGoogleReview,
  sortReviewsByRatingAndRecency,
  type GoogleReview,
  type ReviewRow,
  type ReviewsPayload,
} from "@/lib/reviews-store";
import { getRequestStaffRole } from "@/lib/server/api-helpers";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/server/rate-limit";

interface GooglePlacesV1Review {
  name?: string;
  relativePublishTimeDescription?: string;
  rating?: number;
  text?: { text?: string; languageCode?: string };
  originalText?: { text?: string; languageCode?: string };
  authorAttribution?: {
    displayName?: string;
    uri?: string;
    photoUri?: string;
  };
  publishTime?: string;
  googleMapsUri?: string;
}

interface GooglePlacesV1Response {
  id?: string;
  displayName?: { text?: string };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: GooglePlacesV1Review[];
}

/** Reseñas cargadas a mano por la sala (tabla `reviews`, lectura pública). */
async function fetchManualReviews(): Promise<GoogleReview[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/reviews?select=id,author_name,author_role,rating,body,published_at,relative_time_label,source_url&order=rating.desc,published_at.desc&limit=60`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        next: { revalidate: 300, tags: ["reviews"] },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as ReviewRow[];
    return Array.isArray(rows) ? rows.map(reviewRowToGoogleReview) : [];
  } catch {
    return [];
  }
}

/** Reseñas en vivo de Google Places (New). null si no hay clave o falla. */
async function fetchPlacesReviews(
  apiKey: string,
  placeId: string,
): Promise<{ reviews: GoogleReview[]; rating?: number; total?: number; mapsUrl?: string } | null> {
  const fieldMask = "id,displayName,rating,userRatingCount,googleMapsUri,reviews";
  let place: GooglePlacesV1Response | null = null;
  if (placeId.startsWith("ChIJ")) {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=es-MX`,
      {
        headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": fieldMask },
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (res.ok) place = (await res.json()) as GooglePlacesV1Response;
  }
  if (!place) {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": fieldMask.split(",").map((f) => `places.${f}`).join(","),
      },
      body: JSON.stringify({
        textQuery: "Ulular sala de ensayo, C. Primavera 32B, Centro, Santiago de Querétaro",
        languageCode: "es-MX",
      }),
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) place = ((await res.json()) as { places?: GooglePlacesV1Response[] }).places?.[0] ?? null;
  }
  if (!place) return null;

  const reviews: GoogleReview[] = (place.reviews ?? [])
    .filter((rev) => (rev.text?.text || rev.originalText?.text) && rev.authorAttribution?.displayName)
    .map((rev, idx) => ({
      id: rev.name || `gplaces-rev-${idx}`,
      authorName: rev.authorAttribution!.displayName!,
      authorRole: "Reseña en Google Maps",
      rating: Math.min(5, Math.max(1, Math.round(rev.rating ?? 5))) as GoogleReview["rating"],
      text: (rev.text?.text || rev.originalText?.text)!,
      publishedAt: rev.publishTime || "",
      relativeTimeLabel: rev.relativePublishTimeDescription || "",
      sourceUrl: rev.googleMapsUri || place?.googleMapsUri,
      verifiedGoogle: true,
    }));
  return { reviews, rating: place.rating, total: place.userRatingCount, mapsUrl: place.googleMapsUri };
}

export async function GET(request: Request) {
  const rl = await rateLimit(`reviews:${clientIp(request)}`, 30, 60);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);

  const { searchParams } = new URL(request.url);
  // Solo el staff puede probar otra key o lugar desde el panel; el público
  // siempre usa los del servidor (evita gastar la key con lugares ajenos).
  const wantsOverride = searchParams.has("apiKey") || searchParams.has("placeId");
  const canOverride = wantsOverride && (await getRequestStaffRole()) !== null;
  const apiKey =
    (canOverride ? searchParams.get("apiKey")?.trim() : "") || process.env.GOOGLE_MAPS_API_KEY || "";
  const placeId =
    (canOverride ? searchParams.get("placeId")?.trim() : "") || process.env.GOOGLE_MAPS_PLACE_ID || "";

  const manual = await fetchManualReviews();
  let payload: ReviewsPayload = {
    mode: "manual",
    reviews: sortReviewsByRatingAndRecency(manual),
    mapsUrl: SOCIAL_LINKS.maps,
  };

  if (apiKey) {
    try {
      const live = await fetchPlacesReviews(apiKey, placeId);
      if (live) {
        payload = {
          mode: "live",
          reviews: sortReviewsByRatingAndRecency(dedupeReviews([...live.reviews, ...manual])),
          liveRating: live.rating,
          liveTotalRatings: live.total,
          mapsUrl: live.mapsUrl || SOCIAL_LINKS.maps,
        };
      }
    } catch {
      // Si Google falla, quedan las reseñas cargadas por la sala.
    }
  }

  return NextResponse.json(payload, {
    headers: wantsOverride
      ? { "Cache-Control": "private, no-store" }
      : { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" },
  });
}
