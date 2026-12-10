import { DEFAULT_EVENTS, type UlularEvent } from "../constants";
import type { EventRow } from "../supabase/types";
import { eventRowToUlularEvent } from "./mappers";

/**
 * Eventos públicos leídos en el servidor (clave anon, tabla `events` es de
 * lectura pública). Así /eventos y la portada traen la cartelera en el HTML
 * inicial: buscadores la ven y la página no «salta» al cargar (CLS).
 * Se revalida cada 5 minutos (ISR).
 */
export async function fetchPublicEventsServer(): Promise<UlularEvent[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return DEFAULT_EVENTS;
  try {
    const res = await fetch(`${url}/rest/v1/events?select=*&order=starts_at.desc`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as EventRow[];
    return Array.isArray(rows) ? rows.map(eventRowToUlularEvent) : [];
  } catch {
    return [];
  }
}
