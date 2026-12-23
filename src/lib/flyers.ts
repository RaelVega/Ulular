/**
 * Flyers de eventos.
 *
 * El panel comprime la imagen en el navegador (WebP, o JPEG si el navegador
 * no sabe codificar WebP) y la sube al bucket público `flyers` de Supabase
 * Storage junto con una miniatura. En la tabla `events` solo se guarda la URL
 * pública, ya no la imagen completa en base64.
 */

export const FLYERS_BUCKET = "flyers";
/** Lado mayor del flyer completo (se ve en el modal de la cartelera). */
export const FLYER_MAX_SIDE = 1600;
/** Lado mayor de la miniatura (la lista la pinta a 240 px; 480 para pantallas retina). */
export const FLYER_THUMB_MAX_SIDE = 480;
/** Archivo original más pesado que aceptamos antes de comprimir. */
export const FLYER_MAX_INPUT_BYTES = 15 * 1024 * 1024;
/** Sufijo de la miniatura junto al archivo completo. */
const THUMB_SUFFIX = "-thumb";

/** Escala (ancho, alto) para que el lado mayor no pase de `maxSide`. Nunca agranda. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide || longest === 0) return { width, height };
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Ruta dentro del bucket si la URL es un flyer de nuestro Storage
 * (`…/storage/v1/object/public/flyers/<ruta>`); si no, null.
 */
export function flyerStoragePath(url: string | null | undefined, supabaseUrl: string): string | null {
  if (!url || !supabaseUrl) return null;
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${FLYERS_BUCKET}/`;
  if (!url.startsWith(prefix)) return null;
  const path = decodeURIComponent(url.slice(prefix.length).split("?")[0] ?? "");
  // Solo nombres que genera el panel: evita borrar rutas raras.
  return /^[\w-]+\.(webp|jpg)$/.test(path) ? path : null;
}

/**
 * ¿`next/image` puede optimizar este flyer? Solo los de `/public/eventos` y los
 * de nuestro bucket (el único host remoto permitido en `next.config.ts`). Una
 * data URL (modo demo) o cualquier otro host se pinta tal cual.
 */
export function canOptimizeFlyer(url: string, supabaseUrl: string): boolean {
  return /^\/eventos\/(thumbs\/)?[\w-]+\.(jpg|webp)$/.test(url) || flyerStoragePath(url, supabaseUrl) !== null;
}

/** Ruta de la miniatura que acompaña a un flyer subido. */
export function flyerThumbPath(path: string): string {
  return path.replace(/\.(webp|jpg)$/, `${THUMB_SUFFIX}.$1`);
}

/**
 * Miniatura para la cartelera: flyers de `/public/eventos` y flyers subidos a
 * Storage tienen una versión ligera; cualquier otra URL se usa tal cual.
 */
export function flyerThumbUrl(url: string, supabaseUrl = ""): string {
  if (/^\/eventos\/[\w.-]+\.jpg$/.test(url)) return url.replace("/eventos/", "/eventos/thumbs/");
  const path = flyerStoragePath(url, supabaseUrl);
  if (path && !path.includes(THUMB_SUFFIX)) {
    return url.replace(path, flyerThumbPath(path));
  }
  return url;
}

/** Nombre único para un flyer nuevo. */
export function newFlyerPath(ext: "webp" | "jpg"): string {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${id}.${ext}`;
}

export interface CompressedFlyer {
  full: Blob;
  thumb: Blob;
  ext: "webp" | "jpg";
  mime: "image/webp" | "image/jpeg";
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function renderScaled(
  bitmap: ImageBitmap,
  maxSide: number,
  type: "image/webp" | "image/jpeg",
  quality: number,
): Promise<Blob | null> {
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // Fondo oscuro por si el original trae transparencia (PNG) y se guarda en JPEG.
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvasToBlob(canvas, type, quality);
}

/** Comprime el flyer en el navegador: completo (1600 px) y miniatura (480 px). */
export async function compressFlyer(file: File): Promise<CompressedFlyer> {
  if (!file.type.startsWith("image/")) {
    throw new Error("El archivo no es una imagen.");
  }
  if (file.size > FLYER_MAX_INPUT_BYTES) {
    throw new Error("La imagen pesa más de 15 MB. Usa una más ligera.");
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se pudo leer la imagen. Prueba con JPG, PNG o WebP.");
  }
  try {
    // Safari no codifica WebP en canvas: devuelve PNG. En ese caso, JPEG.
    let full = await renderScaled(bitmap, FLYER_MAX_SIDE, "image/webp", 0.82);
    if (full && full.type === "image/webp") {
      const thumb = await renderScaled(bitmap, FLYER_THUMB_MAX_SIDE, "image/webp", 0.78);
      if (thumb) return { full, thumb, ext: "webp", mime: "image/webp" };
    }
    full = await renderScaled(bitmap, FLYER_MAX_SIDE, "image/jpeg", 0.85);
    const thumb = await renderScaled(bitmap, FLYER_THUMB_MAX_SIDE, "image/jpeg", 0.8);
    if (!full || !thumb) throw new Error("No se pudo comprimir la imagen.");
    return { full, thumb, ext: "jpg", mime: "image/jpeg" };
  } finally {
    bitmap.close();
  }
}

/** Blob → data URL (solo modo demo, donde no hay Storage). */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(blob);
  });
}
