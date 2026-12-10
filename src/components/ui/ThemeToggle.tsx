"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type ThemeMode = "dark" | "light";
export type AccentTone =
  | "blue"
  | "purple"
  | "amber"
  | "crimson"
  | "emerald"
  | "mono";

const ACCENT_OPTIONS: { id: AccentTone; label: string; swatch: string }[] = [
  { id: "purple", label: "Morado", swatch: "#A855F7" },
  { id: "crimson", label: "Rojo", swatch: "#EF4444" },
  { id: "blue", label: "Azul", swatch: "#3B82F6" },
  { id: "amber", label: "Ámbar", swatch: "#F59E0B" },
  { id: "emerald", label: "Verde", swatch: "#10B981" },
  { id: "mono", label: "Monocromo", swatch: "#9A9A9A" },
];

/**
 * Modos de visión de color. Cada uno fija una paleta segura para ese tipo
 * de daltonismo (ver globals.css, `data-vision`). Se recuerda entre visitas
 * (localStorage) porque es una necesidad de la persona, no una preferencia
 * de la visita.
 */
export type VisionMode = "normal" | "rg" | "by" | "achro";

const VISION_OPTIONS: {
  id: VisionMode;
  label: string;
  detail: string;
}[] = [
  { id: "normal", label: "Colores originales", detail: "Visión de color típica" },
  {
    id: "rg",
    label: "Rojo-verde",
    detail: "Protanopia, deuteranopia y sus formas leves",
  },
  {
    id: "by",
    label: "Azul-amarillo",
    detail: "Tritanopia y tritanomalía",
  },
  {
    id: "achro",
    label: "Sin color",
    detail: "Acromatopsia: solo blanco, negro y grises",
  },
];

const VISION_KEY = "ulular_vision_v1";

function applyVision(mode: VisionMode) {
  if (mode === "normal") document.documentElement.removeAttribute("data-vision");
  else document.documentElement.setAttribute("data-vision", mode);
}

/** Acento por defecto de cada tema mientras el usuario no elija uno. */
const DEFAULT_ACCENT: Record<ThemeMode, AccentTone> = {
  dark: "purple",
  light: "crimson",
};

const ACCENT_KEY = "ulular_accent_v1";

/**
 * En el sitio público la elección dura solo la visita (sessionStorage): cada
 * vez que alguien entra, arranca en oscuro + morado. En el panel se recuerda.
 */
function themeStorage(isAdmin: boolean): Storage {
  return isAdmin ? window.localStorage : window.sessionStorage;
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;
  const storageKey = isAdmin ? "ulular_admin_theme_v1" : "ulular_site_theme_v1";
  const defaultTheme: ThemeMode = isAdmin ? "light" : "dark";

  const [theme, setTheme] = useState<ThemeMode>(defaultTheme);
  // null = el usuario no ha elegido: se usa el acento por defecto del tema.
  const [chosenAccent, setChosenAccent] = useState<AccentTone | null>(null);
  const accent = chosenAccent ?? DEFAULT_ACCENT[theme];
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [vision, setVision] = useState<VisionMode>("normal");
  const [visionOpen, setVisionOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncFromStorage = () => {
      const storage = themeStorage(isAdmin);
      const savedTheme = storage.getItem(storageKey) as ThemeMode | null;
      const nextTheme: ThemeMode =
        savedTheme === "light" || savedTheme === "dark"
          ? savedTheme
          : defaultTheme;

      const savedAccent = storage.getItem(ACCENT_KEY) as AccentTone | null;
      const nextAccent =
        savedAccent && ACCENT_OPTIONS.some((a) => a.id === savedAccent)
          ? savedAccent
          : null;

      const savedVision = window.localStorage.getItem(VISION_KEY) as VisionMode | null;
      const nextVision =
        savedVision && VISION_OPTIONS.some((v) => v.id === savedVision)
          ? savedVision
          : "normal";
      setVision(nextVision);
      applyVision(nextVision);

      setTheme(nextTheme);
      setChosenAccent(nextAccent);
      document.documentElement.setAttribute("data-theme", nextTheme);
      // Sin elección, no hay data-accent: el CSS aplica el acento del tema.
      if (nextAccent) {
        document.documentElement.setAttribute("data-accent", nextAccent);
      } else {
        document.documentElement.removeAttribute("data-accent");
      }
    };

    syncFromStorage();
    window.addEventListener("ulular-theme-updated", syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener("ulular-theme-updated", syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [storageKey, defaultTheme, isAdmin]);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    if (typeof window !== "undefined") {
      themeStorage(isAdmin).setItem(storageKey, next);
      window.dispatchEvent(new Event("ulular-theme-updated"));
    }
  };

  const selectAccent = (nextAccent: AccentTone) => {
    setChosenAccent(nextAccent);
    document.documentElement.setAttribute("data-accent", nextAccent);
    if (typeof window !== "undefined") {
      themeStorage(isAdmin).setItem(ACCENT_KEY, nextAccent);
      window.dispatchEvent(new Event("ulular-theme-updated"));
    }
    setPaletteOpen(false);
  };

  const selectVision = (next: VisionMode) => {
    setVision(next);
    applyVision(next);
    if (typeof window !== "undefined") {
      if (next === "normal") window.localStorage.removeItem(VISION_KEY);
      else window.localStorage.setItem(VISION_KEY, next);
      window.dispatchEvent(new Event("ulular-theme-updated"));
    }
    setVisionOpen(false);
  };

  // Con un modo de visión activo, el acento lo fija el modo.
  const accentLocked = vision !== "normal";

  const currentAccent =
    ACCENT_OPTIONS.find((a) => a.id === accent) ?? ACCENT_OPTIONS[0]!;

  return (
    <div className="relative inline-flex items-center gap-1.5 shrink-0">
      {/* Botón Claro / Oscuro */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={
          theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
        }
        title={
          theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
        }
        className={`ulular-btn-3d inline-flex items-center justify-center gap-1.5 border border-tolex bg-ink-2 hover:border-accent text-bone h-10 ${
          compact ? "w-10 px-0" : "px-3"
        } font-mono-specs text-[0.68rem] uppercase tracking-wider cursor-pointer shrink-0`}
      >
        {theme === "dark" ? (
          <>
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              className="w-4 h-4 text-accent shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <circle cx="10" cy="10" r="3.5" />
              <path d="M10 2v2.2M10 15.8V18M2 10h2.2M15.8 10H18M4.3 4.3l1.6 1.6M14.1 14.1l1.6 1.6M15.7 4.3l-1.6 1.6M5.9 14.1l-1.6 1.6" />
            </svg>
            {!compact && <span>Oscuro</span>}
          </>
        ) : (
          <>
            <svg
              viewBox="0 0 20 20"
              aria-hidden="true"
              className="w-4 h-4 text-accent shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <path d="M15.5 12.8A6.5 6.5 0 0 1 7.2 4.5a6.5 6.5 0 1 0 8.3 8.3Z" />
            </svg>
            {!compact && <span>Claro</span>}
          </>
        )}
      </button>

      {/* Selector de acento en vivo */}
      <button
        type="button"
        onClick={() => {
          setVisionOpen(false);
          setPaletteOpen((v) => !v);
        }}
        disabled={accentLocked}
        aria-label="Cambiar color de acento"
        title={
          accentLocked
            ? "El modo de visión fija el color de acento"
            : "Probar color de acento"
        }
        className={`ulular-btn-3d inline-flex items-center justify-center gap-1.5 border border-tolex bg-ink-2 hover:border-accent text-bone h-10 ${
          compact ? "w-10 px-0" : "px-3"
        } font-mono-specs text-[0.68rem] cursor-pointer shrink-0 disabled:cursor-not-allowed disabled:opacity-40`}
      >
        <span
          style={{
            backgroundColor: accentLocked
              ? "var(--color-accent)"
              : currentAccent.swatch,
            borderRadius: "9999px",
          }}
          className="w-3 h-3 inline-block shrink-0"
        />
        {!compact && <span className="hidden sm:inline">Acento</span>}
      </button>

      {/* Modo de visión de color (daltonismo) */}
      <button
        type="button"
        onClick={() => {
          setPaletteOpen(false);
          setVisionOpen((v) => !v);
        }}
        aria-label="Modo de visión de color (daltonismo)"
        aria-expanded={visionOpen}
        aria-pressed={vision !== "normal"}
        title="Modo para daltonismo"
        className={`ulular-btn-3d inline-flex items-center justify-center gap-1.5 border bg-ink-2 hover:border-accent text-bone h-10 ${
          vision !== "normal" ? "border-accent" : "border-tolex"
        } ${compact ? "w-10 px-0" : "px-3"} font-mono-specs text-[0.68rem] cursor-pointer shrink-0`}
      >
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="w-4 h-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10Z" />
          <circle cx="10" cy="10" r="2.6" />
          {vision !== "normal" && (
            <circle cx="10" cy="10" r="1" fill="currentColor" stroke="none" />
          )}
        </svg>
        {!compact && <span className="hidden sm:inline">Visión</span>}
      </button>

      {visionOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-50 border border-tolex bg-ink-2 p-2 shadow-lg w-[260px] max-w-[calc(100vw-2rem)]">
          <p className="font-label-caps text-[0.58rem] text-ash px-2 py-1 border-b border-tolex mb-1">
            Modo para daltonismo
          </p>
          <div className="flex flex-col gap-0.5" role="radiogroup" aria-label="Modo de visión de color">
            {VISION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={vision === opt.id}
                onClick={() => selectVision(opt.id)}
                className={`flex items-start justify-between gap-2 px-2 py-2 text-left cursor-pointer transition-colors ${
                  vision === opt.id
                    ? "bg-ink-3 text-bone"
                    : "text-ash hover:text-bone hover:bg-ink-3"
                }`}
              >
                <span className="flex flex-col gap-0.5">
                  <span className="font-mono-specs text-xs font-medium">
                    {opt.label}
                  </span>
                  <span className="text-[0.7rem] leading-snug text-ash">
                    {opt.detail}
                  </span>
                </span>
                {vision === opt.id && (
                  <span className="text-accent text-[0.65rem] pt-0.5" aria-hidden="true">
                    ●
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {paletteOpen && !accentLocked && (
        <div className="absolute right-0 top-full mt-1.5 z-50 border border-tolex bg-ink-2 p-2 shadow-lg min-w-[175px]">
          <p className="font-label-caps text-[0.58rem] text-ash px-2 py-1 border-b border-tolex mb-1">
            Color de acento
          </p>
          <div className="flex flex-col gap-0.5">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectAccent(opt.id)}
                className={`flex items-center justify-between gap-2 px-2 py-1.5 text-left font-mono-specs text-xs cursor-pointer transition-colors ${
                  accent === opt.id
                    ? "bg-ink-3 text-bone font-medium"
                    : "text-ash hover:text-bone hover:bg-ink-3"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    style={{
                      backgroundColor: opt.swatch,
                      borderRadius: "9999px",
                    }}
                    className="w-2.5 h-2.5 inline-block shrink-0"
                  />
                  {opt.label}
                </span>
                {accent === opt.id && (
                  <span className="text-accent text-[0.65rem]">●</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
