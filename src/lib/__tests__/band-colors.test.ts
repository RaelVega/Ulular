import { describe, expect, it } from "vitest";
import { BAND_PALETTE, bandColor, buildBandColorMap, colorFor, normalizeBandName } from "../band-colors";

describe("bandColor", () => {
  it("la misma banda tiene siempre el mismo color, sin importar mayúsculas, acentos o espacios", () => {
    expect(bandColor("Los Zopilotes")).toBe(bandColor("  los   ZOPILOTES "));
    expect(bandColor("Cactus Eléctrico")).toBe(bandColor("cactus electrico"));
    expect(normalizeBandName(" Distorsión  Querétaro ")).toBe("distorsion queretaro");
  });

  it("siempre devuelve un color de la paleta", () => {
    for (const name of ["", "A", "Ruido Blanco", "Volcán Dormido", "🎸"]) {
      expect(BAND_PALETTE).toContain(bandColor(name));
    }
  });

  const names = [
    "Ruido Blanco", "Los Zopilotes", "Marea Baja", "Cactus Eléctrico", "Niebla Roja",
    "Sofía Ramos", "Hormiga Atómica", "Distorsión Querétaro", "Escuela de Rock QRO",
    "Volcán Dormido", "Trío Jazz Centro",
  ];
  const bookings = names.map((band_name, i) => ({
    band_name,
    created_at: `2026-12-01T00:00:${String(i).padStart(2, "0")}Z`,
  }));

  it("da un color distinto a cada banda mientras alcance la paleta", () => {
    const map = buildBandColorMap(bookings);
    expect(new Set(names.map((n) => colorFor(map, n))).size).toBe(names.length);
  });

  it("una banda nueva no le cambia el color a las que ya existían", () => {
    const before = buildBandColorMap(bookings);
    const after = buildBandColorMap([
      ...bookings,
      { band_name: "Banda Nueva", created_at: "2026-12-07T00:00:00Z" },
    ]);
    for (const n of names) expect(colorFor(after, n)).toBe(colorFor(before, n));
    expect(names.map((n) => colorFor(after, n))).not.toContain(colorFor(after, "Banda Nueva"));
  });

  it("varias reservas de la misma banda comparten color", () => {
    const map = buildBandColorMap([...bookings, { band_name: "ruido blanco", created_at: "2026-12-09T00:00:00Z" }]);
    expect(colorFor(map, "RUIDO BLANCO")).toBe(colorFor(map, "Ruido Blanco"));
  });
});
