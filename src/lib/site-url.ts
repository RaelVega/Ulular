/** URL pública del sitio (canónicas, sitemap, Open Graph). Sin «/» final. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://ulular.mx").replace(/\/$/, "");

/**
 * ¿Pueden los buscadores indexar este despliegue? Solo cuando se lanza el
 * dominio real se pone NEXT_PUBLIC_SITE_INDEXABLE=true. Las versiones de
 * prueba (*.vercel.app, local) quedan fuera de Google.
 */
export const SITE_INDEXABLE = process.env.NEXT_PUBLIC_SITE_INDEXABLE === "true";
