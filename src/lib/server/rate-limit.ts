import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../supabase/server";
import { isSupabaseServerConfigured } from "./api-helpers";

/**
 * Límite de peticiones por ventana fija. SOLO servidor.
 *
 * - Si la migración 0006 está aplicada, el conteo vive en Postgres
 *   (`hit_rate_limit`): compartido entre todas las instancias de Vercel.
 * - Si no (o si la BD falla), cae a un contador en memoria por instancia:
 *   menos estricto en serverless, pero nunca deja el endpoint sin freno.
 */

export interface RateLimitResult {
  ok: boolean;
  /** Segundos hasta que se reinicia la ventana. */
  retryAfter: number;
}

type Bucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, Bucket>();
const MAX_MEMORY_KEYS = 10_000;

export function hitMemoryLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number = Date.now(),
): RateLimitResult {
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= nowMs) {
    if (memoryBuckets.size >= MAX_MEMORY_KEYS) {
      for (const [k, b] of memoryBuckets) if (b.resetAt <= nowMs) memoryBuckets.delete(k);
      if (memoryBuckets.size >= MAX_MEMORY_KEYS) memoryBuckets.clear();
    }
    memoryBuckets.set(key, { count: 1, resetAt: nowMs + windowSeconds * 1000 });
    return { ok: true, retryAfter: windowSeconds };
  }
  bucket.count += 1;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - nowMs) / 1000));
  return { ok: bucket.count <= limit, retryAfter };
}

/** Solo para pruebas. */
export function resetMemoryLimits() {
  memoryBuckets.clear();
}

// Si la función no existe en la BD (migración 0006 sin aplicar), no se
// vuelve a intentar en esta instancia.
let dbLimiterAvailable = true;

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  // Siempre cuenta en memoria: freno inmediato aunque la BD falle.
  const mem = hitMemoryLimit(key, limit, windowSeconds);
  if (!mem.ok) return mem;

  if (dbLimiterAvailable && isSupabaseServerConfigured()) {
    try {
      const client = createSupabaseAdminClient();
      const { data, error } = await client.rpc("hit_rate_limit", {
        p_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });
      if (error) {
        if (/hit_rate_limit/.test(error.message) || error.code === "PGRST202") {
          dbLimiterAvailable = false;
        }
        return mem;
      }
      const row = (Array.isArray(data) ? data[0] : data) as
        | { allowed: boolean; retry_after: number }
        | null;
      if (row) return { ok: row.allowed, retryAfter: Math.max(1, row.retry_after) };
    } catch {
      return mem;
    }
  }
  return mem;
}

/** IP del cliente (Vercel y proxies ponen la real en x-forwarded-for). */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function tooManyRequests(retryAfter: number, message?: string) {
  return NextResponse.json(
    {
      ok: false,
      error:
        message ??
        "Demasiados intentos seguidos. Espera un momento y vuelve a intentarlo.",
    },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

/** Rechaza cuerpos más grandes que `maxBytes` antes de leerlos. */
export function bodyTooLarge(request: Request, maxBytes: number): boolean {
  const len = Number(request.headers.get("content-length") ?? 0);
  return Number.isFinite(len) && len > maxBytes;
}
