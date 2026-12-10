/** URL pública del sitio (canónicas, sitemap, Open Graph). Sin «/» final. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://ulular.mx").replace(/\/$/, "");
