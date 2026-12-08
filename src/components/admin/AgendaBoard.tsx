"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { LiveBadge } from "@/components/ui/LiveBadge";
import {
  addDaysToDateStr,
  buildAgendaWeek,
  summarizeAgenda,
  todayQueretaroDateStr,
  weekStartMonday,
  type AgendaBlock,
  type AgendaDay,
} from "@/lib/agenda-grid";
import { BAND_TEXT_COLOR, buildBandColorMap, colorFor, type BandColorMap } from "@/lib/band-colors";
import { formatBookingDateHuman } from "@/lib/bookings-engine";
import type { OpenHoursMap } from "@/lib/constants";
import { removeBlackout, updateBooking } from "@/lib/data/admin";
import { useLiveAgenda } from "@/lib/data/live";
import type { BlackoutDateRow, BookingRow, BookingStatus } from "@/lib/supabase/types";
import { buildStudioConfirmToBandUrl, buildWhatsAppUrl } from "@/lib/whatsapp";

/** Alto de cada hora en la vista semanal (px). */
const ROW_PX = 44;

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Por confirmar",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  late_cancel: "Cancelada tarde",
  expired: "Expirada",
  no_show: "No llegó",
  completed: "Completada",
};

const STATUS_ICON: Partial<Record<BookingStatus, string>> = {
  pending: "◷",
  confirmed: "✓",
  completed: "■",
  no_show: "×",
};

/**
 * Estilo de cada bloque: el COLOR identifica a la banda (siempre el mismo por
 * nombre) y la FORMA el estado: relleno = confirmada, borde punteado + tinte =
 * por confirmar, gris con barra lateral de color = completada (ya pasó),
 * rayado = no llegó / bloqueo.
 */
function blockClass(block: AgendaBlock, selected: boolean): string {
  const ring = selected ? " outline outline-2 outline-offset-1 outline-bone" : "";
  if (block.kind === "blackout") return `bg-ink-2 bg-hatch border border-tolex text-ash${ring}`;
  switch (block.booking?.status) {
    case "confirmed":
      return `border${ring}`;
    case "pending":
      return `text-bone border-2 border-dashed${ring}`;
    case "no_show":
      return `bg-ink-2 bg-hatch text-ash border border-tolex border-l-4 line-through${ring}`;
    default:
      // Completada: gris neutro + barra gruesa del color de la banda, sin tinte.
      return `bg-ink-3 text-ash border border-tolex${ring}`;
  }
}

function blockStyle(block: AgendaBlock, colors: BandColorMap): CSSProperties | undefined {
  if (block.kind !== "booking" || !block.booking) return undefined;
  const color = colorFor(colors, block.booking.band_name);
  switch (block.booking.status) {
    case "confirmed":
      return { backgroundColor: color, borderColor: color, color: BAND_TEXT_COLOR };
    case "pending":
      // Tinte del color (≈22 %) para que el texto del tema siga legible.
      return { backgroundColor: `${color}38`, borderColor: color };
    case "no_show":
      return { borderLeftColor: color };
    default:
      return { borderLeftColor: color, borderLeftWidth: 6 };
  }
}

function weekLabelOf(days: AgendaDay[]): string {
  const first = days[0];
  const last = days.at(-1);
  if (!first || !last) return "";
  return first.monthShort === last.monthShort
    ? `${first.dayNum}–${last.dayNum} ${last.monthShort}`
    : `${first.dayNum} ${first.monthShort} – ${last.dayNum} ${last.monthShort}`;
}

/**
 * Agenda semanal del panel: qué banda ocupa cada hora, en vivo.
 * Desktop/iPad: cuadrícula de 7 días. Celular: un día a la vez en lista.
 */
export function AgendaBoard({
  bookings,
  blackouts,
  openHours,
  onError,
  onCreateAt,
  onBlockAt,
}: {
  bookings: BookingRow[];
  blackouts: BlackoutDateRow[];
  openHours?: OpenHoursMap;
  onError?: (message: string) => void;
  /** Si se pasan, "reserva/bloqueo aquí" abre el formulario en la misma página. */
  onCreateAt?: (dateStr: string, hour: number | null) => void;
  onBlockAt?: (dateStr: string, hour: number | null) => void;
}) {
  const today = todayQueretaroDateStr();
  const [weekStart, setWeekStart] = useState(() => weekStartMonday(today));
  const [mobileDay, setMobileDay] = useState(today);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  /** Hueco libre tocado en la cuadrícula (para reservar o bloquear ahí). */
  const [emptySlot, setEmptySlot] = useState<{ dateStr: string; hour: number | null } | null>(null);
  const selectBlock = (key: string | null) => {
    setSelectedKey(key);
    setEmptySlot(null);
  };
  const [busy, setBusy] = useState(false);

  // Cambios de otros dispositivos (reservas web, otro miembro del staff).
  // Las páginas recargan con `ulular-bookings-updated`.
  const { status } = useLiveAgenda("admin", () => {
    window.dispatchEvent(new Event("ulular-bookings-updated"));
  });

  const week = useMemo(
    () => buildAgendaWeek({ startDate: weekStart, bookings, blackouts, openHours }),
    [weekStart, bookings, blackouts, openHours],
  );
  const summary = summarizeAgenda(week.days);
  const bandColors = useMemo(() => buildBandColorMap(bookings), [bookings]);
  const firstHour = week.hours[0] ?? 11;
  const selected = useMemo(() => {
    for (const d of week.days) {
      const found = d.blocks.find((b) => b.key === selectedKey);
      if (found) return { block: found, day: d };
    }
    return null;
  }, [week.days, selectedKey]);
  const mobile = week.days.find((d) => d.dateStr === mobileDay) ?? week.days[0];

  const goWeek = (delta: number) => {
    const next = addDaysToDateStr(weekStart, delta * 7);
    setWeekStart(next);
    setMobileDay(delta === 0 ? today : next);
    setSelectedKey(null);
  };
  const goToday = () => {
    setWeekStart(weekStartMonday(today));
    setMobileDay(today);
  };

  const nowLocal = new Date(Date.now() - 6 * 3600 * 1000);
  const nowHour = nowLocal.getUTCHours() + nowLocal.getUTCMinutes() / 60;

  const run = async (action: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    const res = await action();
    setBusy(false);
    if (!res.ok) onError?.(res.error ?? "No se pudo completar la acción.");
  };

  return (
    <section className="border border-tolex bg-ink-2" aria-label="Agenda semanal">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tolex px-4 py-3">
        <div className="flex items-center gap-4">
          <h2 className="font-display-title text-2xl text-bone">semana {weekLabelOf(week.days).toLowerCase()}</h2>
          <LiveBadge status={status} />
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline font-mono-specs text-[11px] text-ash mr-2">
            {summary.sessions} ensayos · {summary.hours} h · ${summary.revenue.toLocaleString("es-MX")}
          </span>
          <button
            type="button"
            onClick={() => goWeek(-1)}
            aria-label="Semana anterior"
            className="w-10 h-10 border border-tolex bg-ink text-bone hover:border-bone cursor-pointer"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goToday}
            className="h-10 px-3 border border-tolex bg-ink font-mono-specs text-[11px] uppercase tracking-[0.1em] text-bone hover:border-bone cursor-pointer"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => goWeek(1)}
            aria-label="Semana siguiente"
            className="w-10 h-10 border border-tolex bg-ink text-bone hover:border-bone cursor-pointer"
          >
            ›
          </button>
        </div>
      </div>

      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="min-w-0">
          {/* ── Celular: un día a la vez ── */}
          <div className="md:hidden">
            <div className="grid grid-cols-7 border-b border-tolex">
              {week.days.map((d) => {
                const active = d.dateStr === mobile?.dateStr;
                const count = d.blocks.filter((b) => b.kind === "booking").length;
                return (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => setMobileDay(d.dateStr)}
                    aria-pressed={active}
                    className={`py-2 flex flex-col items-center gap-0.5 cursor-pointer ${
                      active ? "bg-bone text-ink" : "text-bone"
                    }`}
                  >
                    <span className={`font-mono-specs text-[9px] ${active ? "text-ink" : "text-ash"}`}>
                      {d.weekdayShort}
                    </span>
                    <span className="font-display-title text-lg">{d.dayNum}</span>
                    <span className={`font-mono-specs text-[9px] ${active ? "text-ink" : d.isToday ? "text-accent" : "text-smoke"}`}>
                      {d.isToday ? "HOY" : count > 0 ? `${count}` : "·"}
                    </span>
                  </button>
                );
              })}
            </div>
            {mobile && (
              <div className="grid grid-cols-2 gap-2 px-4 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKey(null);
                    setEmptySlot({ dateStr: mobile.dateStr, hour: null });
                  }}
                  className="h-11 border border-dashed border-tolex font-mono-specs text-[11px] uppercase tracking-[0.08em] text-ash hover:text-bone hover:border-bone cursor-pointer"
                >
                  + Agregar en este día
                </button>
                <span className="self-center font-mono-specs text-[10px] text-smoke">
                  Reserva manual o bloqueo
                </span>
              </div>
            )}
            <ul className="divide-y divide-tolex">
              {mobile && mobile.blocks.length === 0 && (
                <li className="px-4 py-8 text-center font-mono-specs text-xs text-ash">
                  Sin ensayos ni bloqueos este día.
                </li>
              )}
              {mobile?.blocks.map((b) => (
                <li key={b.key}>
                  <button
                    type="button"
                    onClick={() => selectBlock(b.key === selectedKey ? null : b.key)}
                    className="w-full flex items-stretch gap-3 px-4 py-3 text-left cursor-pointer"
                  >
                    <span className="w-14 shrink-0 font-mono-specs text-xs text-ash pt-1">
                      {b.timeLabel.split("–")[0]}
                      <br />
                      <span className="text-smoke">{b.timeLabel.split("–")[1]}</span>
                    </span>
                    <span
                      className={`flex-1 min-w-0 px-3 py-2 ${blockClass(b, b.key === selectedKey)}`}
                      style={blockStyle(b, bandColors)}
                    >
                      <span className="block font-semibold truncate">{b.label}</span>
                      <span className="block font-mono-specs text-[10px] uppercase tracking-[0.08em] opacity-80">
                        {b.kind === "blackout"
                          ? "Bloqueado"
                          : `${STATUS_ICON[b.booking!.status] ?? ""} ${STATUS_LABEL[b.booking!.status]} · $${b.booking!.total}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* ── iPad / desktop: semana completa ── */}
          <div className="hidden md:block overflow-x-auto">
            <div
              className="grid min-w-[36rem]"
              style={{ gridTemplateColumns: `3rem repeat(${week.days.length}, minmax(0, 1fr))` }}
            >
              <div className="border-b border-tolex" />
              {week.days.map((d) => (
                <div
                  key={d.dateStr}
                  className={`border-b border-l border-tolex py-2 text-center ${d.isToday ? "bg-bone text-ink" : ""}`}
                >
                  <span className={`block font-mono-specs text-[10px] tracking-[0.12em] ${d.isToday ? "text-ink" : "text-ash"}`}>
                    {d.weekdayShort}
                  </span>
                  <span className="font-display-title text-xl">{d.dayNum}</span>
                </div>
              ))}

              {/* Columna de horas */}
              <div className="relative" style={{ height: week.hours.length * ROW_PX }}>
                {week.hours.map((h, i) => (
                  <span
                    key={h}
                    className="absolute right-1.5 font-mono-specs text-[10px] text-ash"
                    style={{ top: i * ROW_PX + 2 }}
                  >
                    {String(h).padStart(2, "0")}:00
                  </span>
                ))}
              </div>

              {/* Columnas de días */}
              {week.days.map((d) => (
                <div
                  key={d.dateStr}
                  className="relative border-l border-tolex cursor-cell"
                  onClick={(e) => {
                    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                    const hour = firstHour + Math.floor(y / ROW_PX);
                    setSelectedKey(null);
                    setEmptySlot({ dateStr: d.dateStr, hour });
                  }}
                  title="Toca un hueco para reservar o bloquear ahí"
                  style={{
                    height: week.hours.length * ROW_PX,
                    backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${ROW_PX - 1}px, var(--color-tolex) ${ROW_PX - 1}px ${ROW_PX}px)`,
                  }}
                >
                  {d.isToday && nowHour >= firstHour && nowHour <= firstHour + week.hours.length && (
                    <div
                      aria-hidden="true"
                      className="absolute left-0 right-0 h-0.5 bg-accent z-10"
                      style={{ top: (nowHour - firstHour) * ROW_PX }}
                    />
                  )}
                  {emptySlot?.dateStr === d.dateStr && emptySlot.hour !== null && (
                    <div
                      aria-hidden="true"
                      className="absolute left-1 right-1 border-2 border-dashed border-accent pointer-events-none"
                      style={{ top: (emptySlot.hour - firstHour) * ROW_PX + 2, height: ROW_PX - 4 }}
                    />
                  )}
                  {d.blocks.map((b) => {
                    const isSel = b.key === selectedKey;
                    const span = b.endHour - b.startHour;
                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectBlock(isSel ? null : b.key);
                        }}
                        title={`${b.label} · ${b.timeLabel}`}
                        className={`absolute left-1 right-1 px-1.5 py-1 text-left overflow-hidden cursor-pointer ${blockClass(b, isSel)}`}
                        style={{
                          ...blockStyle(b, bandColors),
                          top: (b.startHour - firstHour) * ROW_PX + 2,
                          height: span * ROW_PX - 4,
                        }}
                      >
                        <span className="block text-xs font-semibold leading-tight truncate">
                          {b.kind === "booking" && STATUS_ICON[b.booking!.status] ? `${STATUS_ICON[b.booking!.status]} ` : ""}
                          {b.label}
                        </span>
                        <span className="block font-mono-specs text-[10px] leading-tight opacity-80 truncate">
                          {b.timeLabel.replace(/:00/g, "")} h
                        </span>
                        {span >= 2 && b.kind === "booking" && (
                          <span className="block font-mono-specs text-[10px] leading-tight opacity-80">
                            ${b.booking!.total}
                            {b.booking!.paid ? " · pagado" : ""}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Leyenda */}
          <div className="border-t border-tolex px-4 py-3 space-y-2">
            <p className="font-mono-specs text-[10px] text-ash">
              Cada banda tiene su propio color (siempre el mismo). La forma indica el estado:
            </p>
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono-specs text-[10px] uppercase tracking-[0.1em] text-ash">
              <li className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5" style={{ backgroundColor: "#A0C4FF" }} aria-hidden="true" /> ✓ Confirmada (relleno)
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 border-2 border-dashed" style={{ borderColor: "#A0C4FF", backgroundColor: "#A0C4FF38" }} aria-hidden="true" /> ◷ Por confirmar (punteado)
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-ink-3 border border-tolex" style={{ borderLeftColor: "#A0C4FF", borderLeftWidth: 5 }} aria-hidden="true" /> ■ Completada (gris + barra)
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-ink-2 bg-hatch border border-tolex border-l-4" style={{ borderLeftColor: "#A0C4FF" }} aria-hidden="true" /> × No llegó (rayado + tachado)
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-hatch border border-tolex" aria-hidden="true" /> Bloqueo (rayado)
              </li>
            </ul>
          </div>
        </div>

        {/* Detalle del bloque seleccionado */}
        <aside className="border-t xl:border-t-0 xl:border-l border-tolex p-4" aria-live="polite">
          {emptySlot && !selected ? (
            <EmptySlotActions
              slot={emptySlot}
              onClose={() => setEmptySlot(null)}
              onCreateAt={onCreateAt}
              onBlockAt={onBlockAt}
            />
          ) : !selected ? (
            <div className="font-mono-specs text-xs text-ash space-y-2 xl:pt-2">
              <p className="uppercase tracking-[0.12em] text-bone">Detalle</p>
              <p>Toca un ensayo o un bloqueo para ver sus datos y acciones.</p>
              <p>Toca un hueco vacío para agregar una reserva manual o un bloqueo en esa hora.</p>
            </div>
          ) : selected.block.kind === "blackout" ? (
            <div className="space-y-3">
              <p className="font-mono-specs text-[10px] uppercase tracking-[0.12em] text-ash">Bloqueo</p>
              <h3 className="font-display-title text-2xl text-bone">{selected.block.label.toLowerCase()}</h3>
              <p className="font-mono-specs text-xs text-bone">
                {formatBookingDateHuman(selected.day.dateStr)} · {selected.block.timeLabel}
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (!window.confirm("¿Quitar este bloqueo? El horario quedará disponible.")) return { ok: true };
                    const res = await removeBlackout(selected.block.blackout!.id);
                    if (res.ok) setSelectedKey(null);
                    return res;
                  })
                }
                className="w-full h-11 border border-tolex bg-ink font-mono-specs text-xs uppercase tracking-[0.1em] text-bone hover:border-bone cursor-pointer disabled:opacity-50"
              >
                Quitar bloqueo
              </button>
            </div>
          ) : (
            <BookingDetail
              color={colorFor(bandColors, selected.block.booking!.band_name)}
              booking={selected.block.booking!}
              dateStr={selected.day.dateStr}
              timeLabel={selected.block.timeLabel}
              busy={busy}
              run={run}
            />
          )}
        </aside>
      </div>
    </section>
  );
}

function BookingDetail({
  color,
  booking: b,
  dateStr,
  timeLabel,
  busy,
  run,
}: {
  color: string;
  booking: BookingRow;
  dateStr: string;
  timeLabel: string;
  busy: boolean;
  run: (action: () => Promise<{ ok: boolean; error?: string }>) => Promise<void>;
}) {
  const dateHuman = formatBookingDateHuman(dateStr);
  const [startTime, endTime] = timeLabel.split("–");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const confirmUrl = buildStudioConfirmToBandUrl(b.phone, {
    bandName: b.band_name,
    dateLabel: dateHuman,
    startTime: startTime ?? "",
    endTime: endTime ?? "",
    hours: b.hours,
    total: b.total,
    code: b.code,
    statusUrl: `${origin}/reserva/${b.code}`,
  });
  const chatUrl = buildWhatsAppUrl(b.phone, `Hola ${b.band_name}, te escribimos de Ulular Sala de Ensayo.`);
  const active = b.status === "pending" || b.status === "confirmed";
  const btn =
    "w-full h-11 border font-mono-specs text-xs uppercase tracking-[0.1em] cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2";

  return (
    <div className="space-y-4">
      <div>
        <p className="font-mono-specs text-[10px] uppercase tracking-[0.12em] text-ash">
          {b.code} · {b.source === "admin" ? "Manual" : "Web"}
        </p>
        <h3 className="font-display-title text-2xl text-bone mt-1 break-words flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block w-4 h-4 shrink-0"
            style={{ backgroundColor: color }}
          />
          {b.band_name.toLowerCase()}
        </h3>
        <p
          className={`inline-flex items-center gap-1.5 mt-2 px-2 py-0.5 font-mono-specs text-[10px] uppercase tracking-[0.1em] ${
            b.status === "confirmed"
              ? "bg-bone text-ink"
              : b.status === "pending"
                ? "border border-dashed border-bone text-bone"
                : "border border-tolex text-ash"
          }`}
        >
          {STATUS_ICON[b.status] ?? ""} {STATUS_LABEL[b.status]}
        </p>
      </div>

      <dl className="font-mono-specs text-xs divide-y divide-tolex border-y border-tolex">
        {[
          ["Día", dateHuman],
          ["Horario", `${timeLabel} (${b.hours} h)`],
          ["Total", `$${b.total} MXN · ${b.paid ? "pagado" : "sin pagar"}`],
          ["WhatsApp", b.phone],
          ...(b.contact_name ? [["Contacto", b.contact_name]] : []),
          ...(b.notes ? [["Notas", b.notes]] : []),
          ...(b.admin_notes ? [["Nota interna", b.admin_notes]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-1.5">
            <dt className="text-ash shrink-0">{k}</dt>
            <dd className="text-bone text-right break-words min-w-0">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-2">
        {b.status === "pending" && (
          <a
            href={confirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void run(() => updateBooking(b.id, { status: "confirmed" }))}
            className={`${btn} bg-bone text-ink border-bone hover:opacity-90`}
          >
            <BrandIcon network="whatsapp" className="w-4 h-4 grayscale" />
            Confirmar y avisar
          </a>
        )}
        {b.status === "pending" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => updateBooking(b.id, { status: "confirmed" }))}
            className={`${btn} border-tolex bg-ink text-bone hover:border-bone`}
          >
            Solo confirmar
          </button>
        )}
        {b.status !== "pending" && (
          <a
            href={chatUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${btn} border-tolex bg-ink text-bone hover:border-bone`}
          >
            <BrandIcon network="whatsapp" className="w-4 h-4 grayscale" />
            Escribir a la banda
          </a>
        )}
        {b.status !== "cancelled" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => updateBooking(b.id, { paid: !b.paid }))}
            className={`${btn} border-tolex bg-ink text-bone hover:border-bone`}
          >
            {b.paid ? "Marcar sin pagar" : "Marcar pagado"}
          </button>
        )}
        {active && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (!window.confirm(`¿Cancelar el ensayo de ${b.band_name}? El horario quedará libre.`)) {
                  return { ok: true };
                }
                return updateBooking(b.id, { status: "cancelled" });
              })
            }
            className={`${btn} border-tolex bg-transparent text-ash hover:text-bone hover:border-bone`}
          >
            Cancelar ensayo
          </button>
        )}
        <Link
          href={`/admin/reservas?q=${encodeURIComponent(b.code)}`}
          className="block text-center font-mono-specs text-[11px] text-ash underline underline-offset-4 hover:text-bone pt-1"
        >
          Ver en la lista de reservas →
        </Link>
      </div>
    </div>
  );
}

function EmptySlotActions({
  slot,
  onClose,
  onCreateAt,
  onBlockAt,
}: {
  slot: { dateStr: string; hour: number | null };
  onClose: () => void;
  onCreateAt?: (dateStr: string, hour: number | null) => void;
  onBlockAt?: (dateStr: string, hour: number | null) => void;
}) {
  const query = `fecha=${slot.dateStr}${slot.hour !== null ? `&hora=${slot.hour}` : ""}`;
  const when = `${formatBookingDateHuman(slot.dateStr)}${
    slot.hour !== null ? ` · ${String(slot.hour).padStart(2, "0")}:00` : ""
  }`;
  const btn =
    "w-full h-11 border font-mono-specs text-xs uppercase tracking-[0.1em] cursor-pointer inline-flex items-center justify-center gap-2";
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono-specs text-[10px] uppercase tracking-[0.12em] text-ash">Agregar</p>
          <h3 className="font-display-title text-2xl text-bone mt-1">{when.toLowerCase()}</h3>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="text-ash hover:text-bone cursor-pointer p-2">
          ✕
        </button>
      </div>
      {onCreateAt ? (
        <button type="button" onClick={() => onCreateAt(slot.dateStr, slot.hour)} className={`${btn} bg-bone text-ink border-bone`}>
          + Reserva manual aquí
        </button>
      ) : (
        <Link href={`/admin/reservas?nueva=1&${query}`} className={`${btn} bg-bone text-ink border-bone`}>
          + Reserva manual aquí
        </Link>
      )}
      {onBlockAt ? (
        <button type="button" onClick={() => onBlockAt(slot.dateStr, slot.hour)} className={`${btn} border-tolex bg-ink text-bone hover:border-bone`}>
          Bloquear este horario
        </button>
      ) : (
        <Link href={`/admin/reservas?bloquear=1&${query}`} className={`${btn} border-tolex bg-ink text-bone hover:border-bone`}>
          Bloquear este horario
        </Link>
      )}
    </div>
  );
}
