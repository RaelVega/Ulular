"use client";

import { useEffect } from "react";

/**
 * Enlaces viejos (compartidos antes de que backline y live sessions tuvieran
 * página propia) apuntaban a anclas del inicio. El `#` nunca llega al servidor,
 * así que se redirige aquí. `replace` para que «atrás» no regrese al ancla.
 */
const LEGACY_HASHES: Record<string, string> = {
  "#backline": "/backline",
  "#live-sessions": "/live-sessions",
};

export function legacyHashTarget(hash: string): string | null {
  return LEGACY_HASHES[hash.toLowerCase()] ?? null;
}

export function LegacyHashRedirect() {
  useEffect(() => {
    const target = legacyHashTarget(window.location.hash);
    if (target) window.location.replace(target);
  }, []);
  return null;
}
