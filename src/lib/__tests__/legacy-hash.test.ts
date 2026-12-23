import { describe, expect, it } from "vitest";
import { legacyHashTarget } from "@/components/site/LegacyHashRedirect";

describe("legacyHashTarget", () => {
  it("lleva las anclas viejas a su página propia", () => {
    expect(legacyHashTarget("#backline")).toBe("/backline");
    expect(legacyHashTarget("#Live-Sessions")).toBe("/live-sessions");
  });
  it("deja en paz las demás anclas del inicio", () => {
    expect(legacyHashTarget("#horarios")).toBeNull();
    expect(legacyHashTarget("")).toBeNull();
  });
});
