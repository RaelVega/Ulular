"use client";

import type { PublicCellState, PublicGridDay } from "@/lib/agenda-grid";
import type { LiveStatus } from "@/lib/data/live";
import { LiveBadge } from "@/components/ui/LiveBadge";

const STATE_LABEL: Record<PublicCellState, string> = {
  free: "libre",
  occupied: "ocupado",
  blocked: "no disponible",
  past: "ya pasó",
  closed: "cerrado",
  out_of_range: "aún no se puede reservar",
};

function cellClass(state: PublicCellState, selected: boolean): string {
  if (selected) return "bg-accent";
  switch (state) {
    case "free":
      return "group bg-ink hover:bg-ink-3 cursor-pointer";
    case "occupied":
      return "bg-ash/70";
    case "blocked":
      return "bg-hatch bg-ink";
    case "past":
    case "out_of_range":
    case "closed":
    default:
      // Mismo tono que el fondo del bloque: "no aplica", no compite con ocupado.
      return "bg-ink-2";
  }
}

/**
 * Minicalendario semanal de ocupación del sitio público. Solo muestra
 * estados (libre / ocupado / no disponible), nunca nombres de bandas.
 */
export function OccupancyWeek({
  hours,
  days,
  weekLabel,
  selectedDate,
  selectedStartHour,
  selectedHours,
  status,
  loading,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelectDay,
  onSelectCell,
}: {
  hours: number[];
  days: PublicGridDay[];
  weekLabel: string;
  selectedDate: string;
  selectedStartHour: number | null;
  selectedHours: number;
  status: LiveStatus;
  loading: boolean;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectDay: (dateStr: string) => void;
  onSelectCell: (dateStr: string, hour: number) => void;
}) {
  const isSelected = (dateStr: string, hour: number) =>
    dateStr === selectedDate &&
    selectedStartHour !== null &&
    hour >= selectedStartHour &&
    hour < selectedStartHour + selectedHours;

  return (
    <div className="space-y-3" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-specs text-[11px] uppercase tracking-[0.14em] text-ash">
            Ocupación de la semana
          </p>
          <div className="mt-1">
            <LiveBadge status={status} />
          </div>
        </div>
        <div className="flex items-center">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canPrev}
            aria-label="Semana anterior"
            className="w-11 h-11 border border-tolex bg-ink text-bone font-mono-specs disabled:text-smoke disabled:cursor-not-allowed hover:border-bone cursor-pointer"
          >
            ‹
          </button>
          <span className="min-w-[7.5rem] text-center font-mono-specs text-xs uppercase tracking-[0.1em] text-bone px-2">
            {weekLabel}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={!canNext}
            aria-label="Semana siguiente"
            className="w-11 h-11 border border-tolex bg-ink text-bone font-mono-specs disabled:text-smoke disabled:cursor-not-allowed hover:border-bone cursor-pointer"
          >
            ›
          </button>
        </div>
      </div>

      <div
        role="grid"
        aria-label={`Horarios de la semana ${weekLabel}`}
        className="grid gap-px bg-tolex border border-tolex"
        style={{ gridTemplateColumns: `2.5rem repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {/* Encabezado de días */}
        <div className="bg-ink-2" />
        {days.map((d) => {
          const active = d.dateStr === selectedDate;
          return (
            <button
              key={d.dateStr}
              type="button"
              onClick={() => onSelectDay(d.dateStr)}
              aria-pressed={active}
              className={`py-1.5 flex flex-col items-center leading-tight cursor-pointer ${
                active ? "bg-bone text-ink" : "bg-ink-2 text-bone hover:bg-ink-3"
              }`}
            >
              <span className={`font-mono-specs text-[9px] tracking-[0.1em] ${active ? "text-ink" : "text-ash"}`}>
                {d.weekdayShort}
              </span>
              <span className="font-display-title text-base sm:text-lg">{d.dayNum}</span>
              {d.isToday && (
                <span className={`font-mono-specs text-[8px] tracking-[0.1em] ${active ? "text-ink" : "text-accent"}`}>
                  HOY
                </span>
              )}
            </button>
          );
        })}

        {/* Filas por hora */}
        {hours.map((hour) => (
          <div key={hour} className="contents" role="row">
            <div className="bg-ink-2 flex items-start justify-end pr-1 pt-0.5 font-mono-specs text-[9px] sm:text-[10px] text-ash">
              {String(hour).padStart(2, "0")}
            </div>
            {days.map((d) => {
              const cell = d.cells.find((c) => c.hour === hour);
              const state = cell?.state ?? "closed";
              const selected = isSelected(d.dateStr, hour);
              const label = `${d.weekdayShort} ${d.dayNum}, ${String(hour).padStart(2, "0")}:00 · ${
                selected ? "tu horario" : STATE_LABEL[state]
              }`;
              if (state === "free") {
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    role="gridcell"
                    aria-label={label}
                    title={label}
                    onClick={() => onSelectCell(d.dateStr, hour)}
                    className={`h-7 sm:h-8 flex items-center justify-center transition-colors ${cellClass(state, selected)}`}
                  >
                    {!selected && (
                      <span
                        aria-hidden="true"
                        style={{ borderRadius: "9999px" }}
                        className="w-1 h-1 bg-smoke group-hover:w-2 group-hover:h-2 group-hover:bg-bone transition-all"
                      />
                    )}
                  </button>
                );
              }
              return (
                <div
                  key={d.dateStr}
                  role="gridcell"
                  aria-label={label}
                  title={label}
                  className={`h-7 sm:h-8 ${cellClass(state, selected)}`}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Leyenda */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono-specs text-[10px] uppercase tracking-[0.1em] text-ash">
        <li className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 border border-tolex bg-ink flex items-center justify-center" aria-hidden="true">
            <span style={{ borderRadius: "9999px" }} className="w-1 h-1 bg-smoke" />
          </span>{" "}
          Libre
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 bg-ash/70" aria-hidden="true" /> Ocupado
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 border border-tolex bg-hatch" aria-hidden="true" /> No disponible
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 bg-accent" aria-hidden="true" /> Tu horario
        </li>
        <li className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 border border-tolex bg-ink-2" aria-hidden="true" /> Cerrado
        </li>
      </ul>
      <p className="font-mono-specs text-[10px] text-smoke">
        Toca un cuadro libre para elegir ese día y hora. Los lunes solo abrimos con reserva por WhatsApp.
      </p>
    </div>
  );
}
