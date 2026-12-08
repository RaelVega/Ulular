import type { LiveStatus } from "@/lib/data/live";

/** Indicador "En vivo" del calendario (sin color: punto lleno vs. contorno). */
export function LiveBadge({ status }: { status: LiveStatus }) {
  const live = status === "live";
  return (
    <span
      className="inline-flex items-center gap-1.5 font-mono-specs text-[10px] uppercase tracking-[0.12em] text-ash"
      aria-live="polite"
    >
      <span
        aria-hidden="true"
        style={{ borderRadius: "9999px" }}
        className={`w-2 h-2 border border-bone ${live ? "bg-bone motion-safe:animate-pulse" : "bg-transparent"}`}
      />
      {live ? "En vivo" : status === "connecting" ? "Conectando…" : "Se actualiza cada 30 s"}
    </span>
  );
}
