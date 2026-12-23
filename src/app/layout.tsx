import { SITE_INDEXABLE, SITE_URL } from "@/lib/site-url";
import { fetchPublicSettingsServer } from "@/lib/data/settings-server";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

/*
 * Tipografías guardadas en el proyecto (src/app/fonts, subconjunto latino,
 * fuentes variables con licencia OFL). Antes se descargaban de Google Fonts
 * en cada build, y algunos servidores de Google devuelven direcciones sin
 * extensión que hacen fallar a next/font/google (error «reading '1'»).
 */
const montserrat = localFont({
  src: "./fonts/montserrat-latin-800-900.woff2",
  weight: "800 900",
  variable: "--font-montserrat",
  display: "swap",
});

const cinzel = localFont({
  src: "./fonts/cinzel-latin-400-500.woff2",
  weight: "400 500",
  variable: "--font-cinzel",
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin-400-500.woff2",
  weight: "400 500",
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-400-500.woff2",
  weight: "400 500",
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { pricePerHour } = await fetchPublicSettingsServer();
  const price = `$${pricePerHour}`;
  return {
    metadataBase: new URL(SITE_URL),
    // Versión de prueba: fuera de los buscadores (ver SITE_INDEXABLE).
    ...(SITE_INDEXABLE ? {} : { robots: { index: false, follow: false } }),
    applicationName: "Ulular Sala de Ensayo",
    openGraph: {
      type: "website",
      locale: "es_MX",
      siteName: "Ulular Sala de Ensayo",
      url: "/",
      title: "Ulular · Sala de Ensayo en Querétaro",
      description:
        `Sala de ensayo en el Centro de Querétaro a ${price} la hora. Backline, live sessions, fotografía y sonorización de eventos. Aparta tu horario en línea.`,
    },
    twitter: {
      card: "summary_large_image",
      title: "Ulular · Sala de Ensayo en Querétaro",
      description:
        `Sala de ensayo en el Centro de Querétaro a ${price} la hora. Aparta tu horario en línea.`,
    },
    title: {
      default: "Ulular · Sala de Ensayo",
      template: "%s · Ulular Sala de Ensayo",
    },
    description:
      `Sala de ensayo en Querétaro (${price} la hora). Renta de backline, fotografía y sesiones en vivo. Aparta tu horario en línea.`,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        {
          url: "/brand/favicon-dark-lines.png",
          media: "(prefers-color-scheme: light)",
          type: "image/png",
        },
        {
          url: "/brand/favicon-light-lines.png",
          media: "(prefers-color-scheme: dark)",
          type: "image/png",
        },
      ],
      shortcut: "/brand/favicon-dark-lines.png",
      apple: "/brand/ulular-original.png",
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-MX"
      // Next 16: con scroll-behavior smooth en CSS, esto hace que al cambiar de
      // página salte arriba de inmediato (como en Next 15) en vez de deslizarse.
      data-scroll-behavior="smooth"
      className={`${montserrat.variable} ${cinzel.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased selection:bg-bone selection:text-ink">
        {children}
      </body>
    </html>
  );
}
