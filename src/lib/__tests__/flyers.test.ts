import { describe, expect, it } from "vitest";
import { canOptimizeFlyer, fitWithin, flyerStoragePath, flyerThumbPath, flyerThumbUrl, newFlyerPath } from "../flyers";

const SB = "https://abc.supabase.co";
const PUB = `${SB}/storage/v1/object/public/flyers`;

describe("flyers", () => {
  it("fitWithin reduce el lado mayor y nunca agranda", () => {
    expect(fitWithin(3200, 4000, 1600)).toEqual({ width: 1280, height: 1600 });
    expect(fitWithin(4000, 1000, 1600)).toEqual({ width: 1600, height: 400 });
    expect(fitWithin(800, 1000, 1600)).toEqual({ width: 800, height: 1000 });
  });

  it("flyerStoragePath solo reconoce archivos de nuestro bucket", () => {
    expect(flyerStoragePath(`${PUB}/a1b2-c3.webp`, SB)).toBe("a1b2-c3.webp");
    expect(flyerStoragePath(`${PUB}/a1b2-c3.jpg?v=2`, SB)).toBe("a1b2-c3.jpg");
    expect(flyerStoragePath(`${SB}/storage/v1/object/public/otro/a.webp`, SB)).toBeNull();
    expect(flyerStoragePath(`${PUB}/../secreto.webp`, SB)).toBeNull();
    expect(flyerStoragePath(`${PUB}/carpeta/a.webp`, SB)).toBeNull();
    expect(flyerStoragePath("/eventos/dojua.jpg", SB)).toBeNull();
    expect(flyerStoragePath(`${PUB}/a.webp`, "")).toBeNull();
    expect(flyerStoragePath(null, SB)).toBeNull();
  });

  it("flyerThumbPath agrega el sufijo de miniatura", () => {
    expect(flyerThumbPath("abc.webp")).toBe("abc-thumb.webp");
    expect(flyerThumbPath("abc.jpg")).toBe("abc-thumb.jpg");
  });

  it("flyerThumbUrl apunta a la miniatura correcta", () => {
    expect(flyerThumbUrl("/eventos/dojua.jpg")).toBe("/eventos/thumbs/dojua.jpg");
    expect(flyerThumbUrl(`${PUB}/abc.webp`, SB)).toBe(`${PUB}/abc-thumb.webp`);
    expect(flyerThumbUrl("https://otro.sitio/flyer.png", SB)).toBe("https://otro.sitio/flyer.png");
    expect(flyerThumbUrl(`${PUB}/abc.webp`)).toBe(`${PUB}/abc.webp`);
  });

  it("canOptimizeFlyer solo acepta /public/eventos y nuestro bucket", () => {
    expect(canOptimizeFlyer("/eventos/dojua.jpg", SB)).toBe(true);
    expect(canOptimizeFlyer("/eventos/thumbs/dojua.jpg", SB)).toBe(true);
    expect(canOptimizeFlyer(`${PUB}/abc.webp`, SB)).toBe(true);
    expect(canOptimizeFlyer(`${PUB}/abc-thumb.webp`, SB)).toBe(true);
    expect(canOptimizeFlyer("/eventos/../secreto.jpg", SB)).toBe(false);
    expect(canOptimizeFlyer("data:image/webp;base64,AAAA", SB)).toBe(false);
    expect(canOptimizeFlyer("https://otro.sitio/flyer.png", SB)).toBe(false);
    expect(canOptimizeFlyer(`${PUB}/abc.webp`, "")).toBe(false);
  });

  it("newFlyerPath genera nombres únicos válidos", () => {
    const a = newFlyerPath("webp");
    const b = newFlyerPath("webp");
    expect(a).not.toBe(b);
    expect(flyerStoragePath(`${PUB}/${a}`, SB)).toBe(a);
  });
});
