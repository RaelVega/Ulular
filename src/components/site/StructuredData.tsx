import { ADDRESS, SOCIAL_LINKS, WHATSAPP_NUMBER, type OpenHoursMap } from "@/lib/constants";
import { SITE_URL } from "@/lib/site-url";

const DAY_NAMES = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
} as const;

/** JSON-LD (Schema.org) del negocio y del sitio para buscadores. */
export function StructuredData({
  openHours,
  pricePerHour,
}: {
  openHours: OpenHoursMap;
  pricePerHour: number;
}) {
  const openingHoursSpecification = Object.entries(openHours).flatMap(([day, ranges]) =>
    ranges.map(([opens, closes]) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${DAY_NAMES[day as keyof typeof DAY_NAMES]}`,
      opens,
      closes,
    })),
  );

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}/#negocio`,
        name: "Ulular Sala de Ensayo",
        description:
          "Sala de ensayo en el Centro de Querétaro con backline incluido. Renta de backline, sonorización de eventos, live sessions, fotografía para bandas y transporte de equipo de audio.",
        url: SITE_URL,
        image: `${SITE_URL}/opengraph-image`,
        logo: `${SITE_URL}/brand/ulular-original.png`,
        telephone: `+${WHATSAPP_NUMBER}`,
        priceRange: `$${pricePerHour} MXN por hora`,
        currenciesAccepted: "MXN",
        address: {
          "@type": "PostalAddress",
          streetAddress: ADDRESS.street,
          addressLocality: "Santiago de Querétaro",
          addressRegion: "Qro.",
          postalCode: "76165",
          addressCountry: "MX",
        },
        hasMap: SOCIAL_LINKS.maps,
        openingHoursSpecification,
        sameAs: [SOCIAL_LINKS.instagram, SOCIAL_LINKS.facebook, SOCIAL_LINKS.youtube, SOCIAL_LINKS.tiktok].filter(Boolean),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#sitio`,
        url: SITE_URL,
        name: "Ulular Sala de Ensayo",
        inLanguage: "es-MX",
        publisher: { "@id": `${SITE_URL}/#negocio` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // JSON propio (constantes del sitio), escapando «<» para no cerrar el script.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
