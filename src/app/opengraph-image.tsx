import { ImageResponse } from "next/og";
import { fetchPublicSettingsServer } from "@/lib/data/settings-server";

export const alt = "Ulular · Sala de ensayo en Querétaro";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Tarjeta para compartir en redes (WhatsApp, Facebook, X). */
export default async function OpengraphImage() {
  const { pricePerHour } = await fetchPublicSettingsServer();
  const rings = [520, 430, 340, 250, 160, 70];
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
          justifyContent: "flex-end",
        }}
      >
        {rings.map((d) => (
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
              opacity: 0.85,
            }}
          />
        ))}
        <div style={{ fontSize: 180, fontWeight: 900, letterSpacing: -8, lineHeight: 1 }}>ulular</div>
        <div style={{ fontSize: 40, letterSpacing: 10, marginTop: 12, textTransform: "uppercase" }}>
          Sala de ensayo
        </div>
        <div style={{ fontSize: 28, marginTop: 28, color: "#9a9a9a" }}>
          {`Querétaro · $${pricePerHour} la hora · Aparta tu horario en línea`}
        </div>
      </div>
    ),
    size,
  );
}
