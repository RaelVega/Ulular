import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
// Solo el sitio lanzado se indexa (NEXT_PUBLIC_SITE_INDEXABLE=true); las
// versiones de prueba mandan X-Robots-Tag: noindex en todas las páginas.
const indexable = process.env.NEXT_PUBLIC_SITE_INDEXABLE === "true";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).host : "";

/**
 * Content-Security-Policy. Next inyecta scripts inline para hidratar las
 * páginas estáticas, por eso `script-src` lleva 'unsafe-inline' (sin nonce,
 * que obligaría a renderizar todo en cada petición). Lo que sí se cierra:
 * de dónde se conecta, qué se puede incrustar y quién nos puede incrustar.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  [
    "connect-src 'self'",
    supabaseHost && `https://${supabaseHost} wss://${supabaseHost}`,
    "https://challenges.cloudflare.com",
    // Sentry (monitoreo de errores), solo para enviar reportes.
    "https://*.ingest.sentry.io https://*.ingest.us.sentry.io",
    // En desarrollo (localhost y celular en la red local): recarga en caliente.
    isDev && "ws: http:",
  ]
    .filter(Boolean)
    .join(" "),
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://maps.google.com https://www.google.com https://challenges.cloudflare.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  !isDev && "upgrade-insecure-requests",
]
  .filter(Boolean)
  .join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  // HSTS solo tiene efecto en HTTPS (producción); el navegador lo ignora en http.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Las pruebas E2E compilan aparte (modo demo) para no pisar el build normal.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  images: {
    // next/image entrega WebP y ajusta el tamaño a la pantalla.
    formats: ["image/webp"],
    // Igual que las fotos de /public: un día (cada conversión cuenta en Vercel).
    minimumCacheTTL: 86400,
    // Único host remoto: los flyers del bucket público de Supabase.
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/flyers/**" }]
      : [],
  },
  allowedDevOrigins: ["192.168.1.113", "192.168.1.106", "192.168.1.79", "192.168.1.72", "192.168.1.65", "192.168.1.*"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...(indexable
        ? []
        : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]),
      {
        // Fotos de /public: un día en caché y una semana sirviendo la vieja
        // mientras se revalida (los nombres no llevan hash).
        source: "/:dir(backline|eventos|transporte|brand)/:file*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        // Páginas privadas: nunca indexar.
        source: "/:dir(admin|reserva|api|propuestabtn1|propuestabtn2|propuestabtn3|propuestabtn4)/:rest*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
