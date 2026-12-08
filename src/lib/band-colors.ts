/**
 * Color por banda en el calendario del panel (excepción documentada en
 * DESIGN.md §2.1: solo panel admin; el sitio público sigue monocromo).
 *
 * El color es "aleatorio" pero estable: cada banda parte del color que le toca
 * por un hash de su nombre y, si ya lo usa otra banda, toma el siguiente libre.
 * Las bandas se asignan en orden de su primera reserva, así una banda nueva
 * nunca le cambia el color a las que ya existían.
 * Paleta pastel con texto oscuro (#111): contraste AA en tema claro y oscuro.
 */
export const BAND_PALETTE = [
  "#F6BD60", // ámbar
  "#F28482", // coral
  "#84A59D", // salvia
  "#9AD1D4", // agua
  "#CDB4DB", // lila
  "#A0C4FF", // cielo
  "#FFD6A5", // durazno
  "#B5E48C", // lima
  "#FFADAD", // rosa
  "#BDB2FF", // lavanda
  "#E9C46A", // mostaza
  "#90E0EF", // cian
  "#D4A373", // caramelo
  "#CCD5AE", // olivo
] as const;

export const BAND_TEXT_COLOR = "#111111";

/** Normaliza para que "Los Zopilotes", "los zopilotes " y "LOS ZOPILOTES" coincidan. */
export function normalizeBandName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Hash FNV-1a de 32 bits. */
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function bandColor(name: string): string {
  return BAND_PALETTE[fnv1a(normalizeBandName(name)) % BAND_PALETTE.length]!;
}

export type BandColorMap = Map<string, string>;

/**
 * Asigna un color distinto a cada banda (mientras haya colores libres en la
 * paleta; después se repiten). Recibe las reservas para ordenar por antigüedad.
 */
export function buildBandColorMap(
  bookings: { band_name: string; created_at?: string | null }[],
): BandColorMap {
  const firstSeen = new Map<string, string>();
  for (const b of bookings) {
    const key = normalizeBandName(b.band_name);
    const created = b.created_at ?? "";
    const prev = firstSeen.get(key);
    if (prev === undefined || created < prev) firstSeen.set(key, created);
  }
  const ordered = [...firstSeen.entries()].sort(
    (a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]),
  );

  const map: BandColorMap = new Map();
  const used = new Set<number>();
  for (const [key] of ordered) {
    if (used.size === BAND_PALETTE.length) used.clear();
    let idx = fnv1a(key) % BAND_PALETTE.length;
    while (used.has(idx)) idx = (idx + 1) % BAND_PALETTE.length;
    used.add(idx);
    map.set(key, BAND_PALETTE[idx]!);
  }
  return map;
}

/** Color de una banda según el mapa (o por hash si no está en él). */
export function colorFor(map: BandColorMap | undefined, name: string): string {
  return map?.get(normalizeBandName(name)) ?? bandColor(name);
}
