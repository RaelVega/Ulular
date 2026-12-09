import type { UlularEvent } from "./constants";

/**
 * Eventos de ejemplo para la cartelera (información tomada de los flyers reales
 * de Ulular). Los 10 pasados son reales; los 10 futuros son copias de ejemplo
 * con la misma fecha (día y mes) en 2027, para tener la cartelera llena mientras
 * la sala publica sus próximas fechas desde el panel.
 *
 * Se usan en modo demo (sin Supabase). En Supabase se cargaron como filas de la
 * tabla `events`; se borran con `supabase/seed/borrar_ejemplos.sql`.
 */
type SampleEvent = Omit<UlularEvent, "id" | "date"> & {
  key: string;
  /** Fecha real (pasada) del evento. */
  pastDate: string;
  /** Fecha de ejemplo en el futuro (mismo día y mes). */
  futureDate: string;
};

const ACOUSTIC_RULES = "No cover, no bebidas, no armas.";

const SAMPLE_EVENT_BASE: SampleEvent[] = [
  {
    key: "jr-willy",
    title: "Jr. Willy · Acoustic Live Sessions",
    pastDate: "2026-01-08",
    futureDate: "2027-01-08",
    time: "18:00",
    venue: "Ulular Sala",
    tag: "Live Session",
    description: `Delta blues / hill country desde Querétaro. Originario del Estado de México, Jr. Willy toca dentro y fuera del país desde 2013 (Queretablues, festivales de blues en Colombia, Paraguay y Argentina, Pozos Blues). Sesión acústica en Ulular Sala y por live streaming. ${ACOUSTIC_RULES}`,
  },
  {
    key: "fher-rodriguez",
    title: "Fher Rodríguez · Acoustic Live Sessions",
    pastDate: "2026-01-15",
    futureDate: "2027-01-15",
    time: "19:00",
    venue: "Ulular Sala",
    tag: "Live Session",
    description:
      "Rock / baladas desde Sonora y Querétaro. Nuevo talento de la escena queretana interpretando material propio: un timbre de voz potente y una guitarra. Sesión acústica en Ulular Sala y por live streaming.",
  },
  {
    key: "dojua",
    title: "Dojua · Acoustic Live Sessions",
    pastDate: "2026-01-23",
    futureDate: "2027-01-23",
    time: "18:00",
    venue: "Ulular Sala",
    tag: "Live Session",
    description: `Sesión acústica en vivo en Ulular Sala y por live streaming. ${ACOUSTIC_RULES}`,
  },
  {
    key: "los-susodichos",
    title: "Los Susodichos · Acoustic Live Sessions",
    pastDate: "2026-01-24",
    futureDate: "2027-01-24",
    time: "19:00",
    venue: "Ulular Sala",
    tag: "Live Session",
    description: `Sesión acústica en vivo en Ulular Sala y por live streaming. ${ACOUSTIC_RULES}`,
  },
  {
    key: "dj-set-ji",
    title: "DJ Set House Live por J.i",
    pastDate: "2026-02-06",
    futureDate: "2027-02-06",
    time: "20:00",
    venue: "Ulular Sala",
    tag: "Jam / Especial",
    description: "Set de house en vivo. Cupo limitado, no cover.",
  },
  {
    key: "jess-hernz-las-flores",
    title: "Jess Hernz y Las Flores · Ulular Acoustic Sessions",
    pastDate: "2026-03-27",
    futureDate: "2027-03-27",
    time: "20:00",
    venue: "Ulular",
    tag: "Live Session",
    description: "Ulular Acoustic Sessions con Jess Hernz y Las Flores.",
  },
  {
    key: "culto-al-borrego-2",
    title: "El Culto al Borrego Vol. 2",
    pastDate: "2026-07-04",
    futureDate: "2027-07-04",
    time: "20:00",
    venue: "Pulquería El Borrego",
    tag: "Tocada",
    description:
      "Ulular presenta: Tótem, Los Susodichos y Severe Damage. Cooperación $50.",
  },
  {
    key: "econocturno",
    title: "Econocturno",
    pastDate: "2026-07-24",
    futureDate: "2027-07-24",
    time: "19:00",
    venue: "Museo de la Ciudad",
    tag: "Tocada",
    description: "El Ocelote Negro, Blue Rabbits y Voyteks. Entrada $60.",
  },
  {
    key: "segundo-aniversario",
    title: "Ulular · Segundo Aniversario",
    pastDate: "2025-09-06",
    futureDate: "2027-09-06",
    time: "17:00",
    venue: "Calle Cerro del Tigre 50, col. Las Américas",
    tag: "Aniversario",
    description:
      "Clash of Vlooms, Octopolar, Severe Damage, Blue Rabbits, Malkuth, Los Viernes, Self Enemy Revenge, Rebel Lust y Mottake DJ. Entrada $50.",
  },
  {
    key: "angel-yael",
    title: "Angel Yael en vivo",
    pastDate: "2026-11-07",
    futureDate: "2027-11-07",
    time: "20:00",
    venue: "Ulular Napule Pizza",
    tag: "Tocada",
    description:
      "Balcón de San Pedro s/n, Balcones de San Pablo, 76125 Santiago de Querétaro, Qro.",
  },
];

/** El flyer de cada evento vive en `public/eventos/<key>.jpg`. */
export const SAMPLE_EVENTS: UlularEvent[] = SAMPLE_EVENT_BASE.flatMap(
  ({ key, pastDate, futureDate, ...rest }) => {
    const flyerUrl = `/eventos/${key}.jpg`;
    return [
      { ...rest, flyerUrl, id: `ej-${key}-pasado`, date: pastDate },
      { ...rest, flyerUrl, id: `ej-${key}-proximo`, date: futureDate },
    ];
  },
);

/** Títulos de los eventos de ejemplo (para borrarlos de Supabase). */
export const SAMPLE_EVENT_TITLES = SAMPLE_EVENT_BASE.map((e) => e.title);
