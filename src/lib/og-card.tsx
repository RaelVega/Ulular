import { ImageResponse } from "next/og";

/** Tamaño estándar de las tarjetas para compartir (WhatsApp, Facebook, X). */
export const OG_SIZE = { width: 1200, height: 630 };

const RINGS = [520, 430, 340, 250, 160, 70];

interface OgCardProps {
  /** Título grande. `null` en el inicio, que muestra la marca completa. */
  title: string | null;
  subtitle: string;
}

/**
 * Tarjeta con los anillos del logo a la derecha. En el inicio: «ulular / sala
 * de ensayo»; en las demás páginas: la marca chica arriba y el título de la
 * página en grande. Solo colores de la base (ink, bone, ash).
 */
export function renderOgCard({ title, subtitle }: OgCardProps): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#0a0a0a",
          color: "#f2efe8",
          position: "relative",
          padding: "72px",
          flexDirection: "column",
          justifyContent: title ? "space-between" : "flex-end",
        }}
      >
        {RINGS.map((d) => (
          <div
            key={d}
            style={{
              position: "absolute",
              right: 120 - d / 2 + 260,
              top: 315 - d / 2,
              width: d,
              height: d,
              borderRadius: 9999,
              border: "3px solid #f2efe8",
              opacity: title ? 0.35 : 0.85,
            }}
          />
        ))}
        {/* Satori (ImageResponse) no acomoda bien los fragmentos: cada bloque va en su propio div. */}
        {title ? (
          <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
            <div style={{ fontSize: 64, fontWeight: 900, letterSpacing: -3 }}>ulular</div>
            <div style={{ fontSize: 22, letterSpacing: 8, textTransform: "uppercase", color: "#9a9a9a" }}>
              Sala de ensayo
            </div>
          </div>
        ) : null}
        {title ? (
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 1000 }}>
            <div style={{ fontSize: 96, fontWeight: 900, letterSpacing: -4, lineHeight: 1.02 }}>{title}</div>
            <div style={{ fontSize: 30, marginTop: 28, color: "#9a9a9a" }}>{subtitle}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 180, fontWeight: 900, letterSpacing: -8, lineHeight: 1 }}>ulular</div>
            <div style={{ fontSize: 40, letterSpacing: 10, marginTop: 12, textTransform: "uppercase" }}>
              Sala de ensayo
            </div>
            <div style={{ fontSize: 28, marginTop: 28, color: "#9a9a9a" }}>{subtitle}</div>
          </div>
        )}
      </div>
    ),
    OG_SIZE,
  );
}
