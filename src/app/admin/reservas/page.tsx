"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AgendaBoard } from "@/components/admin/AgendaBoard";
import {
  AdminAlert,
  AdminButton,
  AdminPageHeader,
  AdminPanel,
  AdminStats,
  adminInputClass,
  adminLabelClass,
} from "@/components/admin/ui";
import { StudioIcon } from "@/components/ui/StudioIcon";
import { buildBandColorMap, colorFor } from "@/lib/band-colors";
import { BrandIcon } from "@/components/ui/BrandIcon";
import {
  extractDateAndHoursFromBooking,
  formatBookingDateHuman,
  formatHourLabel,
  pad2,
} from "@/lib/bookings-engine";
import { computeAdminBookingStats } from "@/lib/bookings-store";
import type { OpenHoursMap } from "@/lib/constants";
import { fetchSiteSettings } from "@/lib/data/public";
import {
  addBlackout,
  createAdminBooking,
  deleteBooking,
  listBlackouts,
  listBookings,
  loadAdminSettings,
  removeBlackout,
  requestCalendarSync,
  updateBooking,
  type BookingPatch,
} from "@/lib/data/admin";
import type {
  BlackoutDateRow,
  BookingRow,
  BookingStatus,
} from "@/lib/supabase/types";
import {
  buildStudioCancelToBandUrl,
  buildStudioConfirmToBandUrl,
} from "@/lib/whatsapp";

type FilterTab =
  | "all"
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed";

const STATUS_BADGE: Record<BookingStatus, { label: string; cls: string }> = {
  pending: {
    label: "◷ POR CONFIRMAR",
    cls: "border-dashed border-bone bg-ink-2 text-bone font-semibold",
  },
  confirmed: {
    label: "✓ CONFIRMADA",
    cls: "border-bone bg-bone text-ink font-semibold",
  },
  cancelled: {
    label: "× CANCELADA",
    cls: "border-tolex bg-ink text-smoke line-through",
  },
  late_cancel: {
    label: "× CANCELÓ TARDE (<24 H)",
    cls: "border-2 border-white bg-ink text-bone",
  },
  expired: {
    label: "× EXPIRADA",
    cls: "border-tolex bg-ink text-smoke line-through",
  },
  no_show: {
    label: "NO LLEGÓ",
    cls: "border-tolex bg-hatch bg-ink text-bone",
  },
  completed: {
    label: "■ COMPLETADA",
    cls: "border-tolex bg-ink-3 text-bone",
  },
};

function getTodayDateStr(): string {
  const now = new Date(Date.now() - 6 * 3600 * 1000);
  return `${now.getUTCFullYear()}-${pad2(now.getUTCMonth() + 1)}-${pad2(
    now.getUTCDate(),
  )}`;
}

export default function AdminReservasPage() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [blackouts, setBlackouts] = useState<BlackoutDateRow[]>([]);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Panel desplegable para Reserva Manual (incluye lunes / horario especial)
  const [manualOpen, setManualOpen] = useState(false);
  const [mBandName, setMBandName] = useState("");
  const [mContactName, setMContactName] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mDate, setMDate] = useState(getTodayDateStr);
  const [mStartHour, setMStartHour] = useState(18);
  const [mHours, setMHours] = useState(2);
  const [mStatus, setMStatus] = useState<BookingStatus>("confirmed");
  const [mPaid, setMPaid] = useState(false);
  const [mNotes, setMNotes] = useState("");
  const [mError, setMError] = useState<string | null>(null);
  const [pricePerHour, setPricePerHour] = useState(150);

  // Panel desplegable para Bloqueos de Horario (Blackouts)
  const [blackoutOpen, setBlackoutOpen] = useState(false);
  const [bDate, setBDate] = useState(getTodayDateStr);
  const [bStartHour, setBStartHour] = useState(17);
  const [bEndHour, setBEndHour] = useState(23);
  const [bReason, setBReason] = useState("");

  // Edición rápida de nota interna
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  /** Abre la reserva manual (opcionalmente con día y hora ya elegidos). */
  function openManualAt(dateStr: string | null, hour: number | null) {
    if (dateStr) setMDate(dateStr);
    if (hour !== null) setMStartHour(hour);
    setMError(null);
    setManualOpen(true);
    setBlackoutOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Abre el formulario de bloqueo (opcionalmente con día y hora ya elegidos). */
  function openBlackoutAt(dateStr: string | null, hour: number | null) {
    if (dateStr) setBDate(dateStr);
    if (hour !== null) {
      setBStartHour(hour);
      setBEndHour(Math.min(hour + 2, 24));
    }
    setBlackoutNotice(null);
    setBlackoutOpen(true);
    setManualOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const handleSyncAllCalendar = async () => {
    setSyncMessage("Sincronizando con Google Calendar...");
    const active = bookings.filter(
      (b) => b.status === "pending" || b.status === "confirmed",
    );
    let lastMode: "live" | "simulated" = "simulated";
    for (const bk of active) {
      const res = await requestCalendarSync(bk);
      if (res.mode) lastMode = res.mode;
    }
    setSyncMessage(
      `✓ ${active.length} sesiones sincronizadas con Google Calendar (${
        lastMode === "live" ? "Service Account en vivo" : "Modo simulación local"
      }).`,
    );
    window.setTimeout(() => setSyncMessage(null), 4000);
  };

  const [actionError, setActionError] = useState<string | null>(null);
  const [blackoutNotice, setBlackoutNotice] = useState<string | null>(null);
  const [openHours, setOpenHours] = useState<OpenHoursMap | undefined>(undefined);
  const [view, setView] = useState<"calendar" | "list">("calendar");

  // Atajos desde la consola: ?q=UL-XXXXXX, ?filtro=pending, ?nueva=1, ?bloquear=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    const filtro = params.get("filtro");
    if (q) {
      setSearchQuery(q);
      setView("list");
    }
    if (filtro === "pending" || filtro === "confirmed") {
      setFilterTab(filtro);
      setView("list");
    }
    const fecha = params.get("fecha");
    const hora = Number(params.get("hora"));
    const validFecha = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : null;
    const validHora = Number.isInteger(hora) && hora >= 0 && hora < 24 ? hora : null;
    if (params.get("nueva") === "1") openManualAt(validFecha, validHora);
    if (params.get("bloquear") === "1") openBlackoutAt(validFecha, validHora);
    void fetchSiteSettings().then((st) => setOpenHours(st.openHours));
  }, []);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      Promise.all([listBookings(), listBlackouts(), loadAdminSettings()])
        .then(([bks, bls, { settings }]) => {
          if (!active) return;
          setBookings(bks);
          setBlackouts(bls);
          setPricePerHour(settings.pricePerHour);
        })
        .catch((err: unknown) => {
          if (active) {
            setActionError(
              err instanceof Error ? err.message : "No se pudo cargar la agenda.",
            );
          }
        });
    };
    refresh();
    window.addEventListener("ulular-bookings-updated", refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    // Con Supabase llegan reservas de otros dispositivos.
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("ulular-bookings-updated", refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const runUpdate = (id: string, patch: BookingPatch) => {
    setActionError(null);
    void updateBooking(id, patch).then((res) => {
      if (!res.ok) setActionError(res.error);
    });
  };

  const runDelete = (booking: BookingRow) => {
    if (
      !window.confirm(
        `¿Eliminar definitivamente la reserva ${booking.code} (${booking.band_name})?`,
      )
    ) {
      return;
    }
    setActionError(null);
    void deleteBooking(booking).then((res) => {
      if (!res.ok) setActionError(res.error);
    });
  };

  const runRemoveBlackout = (id: number) => {
    setActionError(null);
    void removeBlackout(id).then((res) => {
      if (!res.ok) setActionError(res.error);
    });
  };

  const stats = useMemo(() => computeAdminBookingStats(bookings), [bookings]);
  const bandColors = useMemo(() => buildBandColorMap(bookings), [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (filterTab === "pending" && b.status !== "pending") return false;
      if (filterTab === "confirmed" && b.status !== "confirmed") return false;
      if (
        filterTab === "cancelled" &&
        b.status !== "cancelled" &&
        b.status !== "late_cancel" &&
        b.status !== "expired"
      )
        return false;
      if (
        filterTab === "completed" &&
        b.status !== "completed" &&
        b.status !== "no_show"
      )
        return false;

      if (!q) return true;
      return (
        b.band_name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        (b.contact_name?.toLowerCase().includes(q) ?? false)
      );
    });

    // Ordenar: pendientes primero, luego por fecha de inicio más cercana
    return [...list].sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return Date.parse(a.starts_at) - Date.parse(b.starts_at);
    });
  }, [bookings, filterTab, searchQuery]);

  const handleCreateManual = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setMError(null);

    if (!mBandName.trim() || mPhone.replace(/\D/g, "").length < 10) {
      setMError("Ingresa el nombre de la banda y un WhatsApp de 10 dígitos.");
      return;
    }

    setBusy(true);
    const res = await createAdminBooking({
      bandName: mBandName,
      contactName: mContactName,
      phone: mPhone,
      dateStr: mDate,
      startHour: mStartHour,
      hours: mHours,
      notes: mNotes,
      status: mStatus,
      paid: mPaid,
      pricePerHour,
    });
    setBusy(false);

    if (!res.ok) {
      setMError(res.error);
      return;
    }

    setMBandName("");
    setMContactName("");
    setMPhone("");
    setMNotes("");
    setManualOpen(false);
  };

  const handleAddBlackout = async (e: FormEvent) => {
    e.preventDefault();
    if (bEndHour <= bStartHour) return;
    setActionError(null);
    const res = await addBlackout({
      dateStr: bDate,
      startHour: bStartHour,
      endHour: bEndHour,
      reason: bReason || "Sala bloqueada por administración",
    });
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    setBlackoutNotice(
      `Listo: ${formatBookingDateHuman(bDate)} de ${formatHourLabel(bStartHour)} a ${formatHourLabel(bEndHour)} quedó bloqueado. Ya no se puede reservar en línea.`,
    );
    setBReason("");
  };

  const getOrigin = () =>
    typeof window !== "undefined"
      ? window.location.origin
      : "https://ulular.mx";

  const hourOptions = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);

  return (
    <div className="max-w-7xl space-y-8">
      {actionError && <AdminAlert onClose={() => setActionError(null)}>{actionError}</AdminAlert>}

      <AdminPageHeader
        eyebrow="Reservas · agenda completa"
        title="reservas."
        actions={
          <>
            <AdminButton variant="primary" onClick={() => (manualOpen ? setManualOpen(false) : openManualAt(null, null))}>
              <StudioIcon name="plus" className="w-4 h-4" />
              {manualOpen ? "Cerrar reserva manual" : "Reserva manual"}
            </AdminButton>
            <AdminButton onClick={() => (blackoutOpen ? setBlackoutOpen(false) : openBlackoutAt(null, null))}>
              <StudioIcon name="clock" className="w-4 h-4" />
              {blackoutOpen ? "Cerrar bloqueos" : `Bloquear horario${blackouts.length ? ` (${blackouts.length})` : ""}`}
            </AdminButton>
            <AdminButton variant="quiet" onClick={handleSyncAllCalendar}>
              ↻ Sincronizar Calendar
            </AdminButton>
          </>
        }
      />

      <AdminStats
        items={[
          {
            label: "Por confirmar",
            value: String(stats.pendingCount),
            hint: stats.pendingCount > 0 ? "Apartan el horario 24 h" : "Todo al día",
            strong: stats.pendingCount > 0,
          },
          {
            label: "Confirmadas",
            value: String(stats.confirmedCount),
            hint: `${stats.confirmedHours} h en total`,
          },
          {
            label: "Total confirmado",
            value: `$${stats.confirmedRevenue.toLocaleString("es-MX")}`,
            hint: "MXN",
          },
          {
            label: "Ya pagado",
            value: `$${stats.paidRevenue.toLocaleString("es-MX")}`,
            hint: `Falta $${Math.max(0, stats.confirmedRevenue - stats.paidRevenue).toLocaleString("es-MX")}`,
          },
        ]}
      />

      {syncMessage && <AdminAlert tone="info">{syncMessage}</AdminAlert>}

      {/* RESERVA MANUAL (incluye lunes y horarios especiales) */}
      {manualOpen && (
        <AdminPanel
          eyebrow="Para ensayos acordados por WhatsApp o en cabina · permite lunes"
          title="nueva reserva manual"
          aside={
            <AdminButton variant="quiet" onClick={() => setManualOpen(false)} aria-label="Cerrar formulario">
              ✕
            </AdminButton>
          }
        >
          <form onSubmit={handleCreateManual} className="space-y-5">
            {mError && <AdminAlert>{mError}</AdminAlert>}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Banda / proyecto *</span>
                <input type="text" required value={mBandName} onChange={(e) => setMBandName(e.target.value)} placeholder="Nombre de la banda" className={adminInputClass} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Contacto</span>
                <input type="text" value={mContactName} onChange={(e) => setMContactName(e.target.value)} placeholder="Nombre de quien reserva" className={adminInputClass} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>WhatsApp (10 dígitos) *</span>
                <input type="tel" inputMode="tel" required value={mPhone} onChange={(e) => setMPhone(e.target.value)} placeholder="442 000 0000" className={adminInputClass} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Fecha (incluye lunes) *</span>
                <input type="date" required value={mDate} onChange={(e) => setMDate(e.target.value)} className={adminInputClass} />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Hora de inicio</span>
                <select value={mStartHour} onChange={(e) => setMStartHour(Number(e.target.value))} className={adminInputClass}>
                  {hourOptions(8, 22).map((h) => (
                    <option key={h} value={h}>{formatHourLabel(h)}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Duración</span>
                <select value={mHours} onChange={(e) => setMHours(Number(e.target.value))} className={adminInputClass}>
                  {[1, 2, 3, 4, 5, 6].map((h) => (
                    <option key={h} value={h}>
                      {h} {h === 1 ? "hora" : "horas"} · ${h * pricePerHour} MXN
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Estado</span>
                <select value={mStatus} onChange={(e) => setMStatus(e.target.value as BookingStatus)} className={adminInputClass}>
                  <option value="confirmed">Confirmada</option>
                  <option value="pending">Por confirmar</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={adminLabelClass}>Notas / equipo extra</span>
                <input type="text" value={mNotes} onChange={(e) => setMNotes(e.target.value)} placeholder="Ej. renta de bajo" className={adminInputClass} />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-tolex">
              <label className="inline-flex items-center gap-2 font-mono-specs text-xs text-bone cursor-pointer min-h-[44px]">
                <input type="checkbox" checked={mPaid} onChange={(e) => setMPaid(e.target.checked)} className="h-4 w-4 accent-[var(--color-bone)]" />
                Ya pagó
              </label>
              <AdminButton type="submit" variant="primary" disabled={busy}>
                {busy ? "Guardando…" : "Guardar reserva"}
              </AdminButton>
            </div>
          </form>
        </AdminPanel>
      )}

      {/* BLOQUEOS DE HORARIO */}
      {blackoutOpen && (
        <AdminPanel
          eyebrow="Mantenimiento, live session, evento privado…"
          title="bloquear horario"
          aside={
            <AdminButton variant="quiet" onClick={() => setBlackoutOpen(false)} aria-label="Cerrar bloqueos">
              ✕
            </AdminButton>
          }
        >
          <p className="font-mono-specs text-xs text-ash">
            Mientras esté bloqueado, ese horario aparece como &quot;no disponible&quot; en /reservar y nadie lo puede apartar en línea. Las reservas que ya existan en ese horario no se cancelan.
          </p>
          {blackoutNotice && <AdminAlert tone="info" onClose={() => setBlackoutNotice(null)}>{blackoutNotice}</AdminAlert>}
          <form onSubmit={handleAddBlackout} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <label className="flex flex-col gap-1.5">
              <span className={adminLabelClass}>Fecha</span>
              <input type="date" required value={bDate} onChange={(e) => setBDate(e.target.value)} className={adminInputClass} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={adminLabelClass}>Desde</span>
              <select value={bStartHour} onChange={(e) => setBStartHour(Number(e.target.value))} className={adminInputClass}>
                {hourOptions(8, 23).map((h) => (
                  <option key={h} value={h}>{formatHourLabel(h)}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={adminLabelClass}>Hasta</span>
              <select value={bEndHour} onChange={(e) => setBEndHour(Number(e.target.value))} className={adminInputClass}>
                {hourOptions(9, 24).map((h) => (
                  <option key={h} value={h}>{h === 24 ? "24:00 (fin del día)" : formatHourLabel(h)}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={adminLabelClass}>Motivo</span>
              <input type="text" value={bReason} onChange={(e) => setBReason(e.target.value)} placeholder="Ej. grabación live session" className={adminInputClass} />
            </label>
            <AdminButton type="submit" variant="primary" disabled={bEndHour <= bStartHour}>
              Bloquear
            </AdminButton>
          </form>
          {bEndHour <= bStartHour && (
            <p className="font-mono-specs text-xs text-bone">! La hora final debe ser después de la inicial.</p>
          )}

          {blackouts.length > 0 && (
            <div>
              <p className={`${adminLabelClass} mb-2`}>Bloqueos activos</p>
              <ul className="divide-y divide-tolex border-y border-tolex">
                {blackouts.map((bl) => {
                  const info = extractDateAndHoursFromBooking(bl);
                  return (
                    <li key={bl.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 font-mono-specs text-xs">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="w-3.5 h-3.5 shrink-0 bg-hatch border border-tolex" aria-hidden="true" />
                        <strong className="text-bone">
                          {formatBookingDateHuman(info.dateStr)} · {info.startLabel}–{info.endLabel}
                        </strong>
                        <span className="text-ash truncate">{bl.reason}</span>
                      </span>
                      <AdminButton
                        variant="quiet"
                        onClick={() => {
                          if (window.confirm("¿Quitar este bloqueo? El horario quedará disponible.")) {
                            runRemoveBlackout(bl.id);
                          }
                        }}
                      >
                        Quitar
                      </AdminButton>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </AdminPanel>
      )}

      {/* Vista: calendario semanal o lista */}
      <div role="tablist" aria-label="Vista de la agenda" className="flex gap-1.5">
        {(
          [
            { id: "calendar", label: "Calendario" },
            { id: "list", label: "Lista" },
          ] as const
        ).map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={`h-11 px-4 font-mono-specs text-xs uppercase tracking-[0.12em] border cursor-pointer transition-colors ${
              view === v.id ? "border-bone bg-bone text-ink font-semibold" : "border-tolex bg-ink-2 text-ash hover:text-bone"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {view === "calendar" && (
        <AgendaBoard
          bookings={bookings}
          blackouts={blackouts}
          openHours={openHours}
          onError={setActionError}
          onCreateAt={openManualAt}
          onBlockAt={openBlackoutAt}
        />
      )}

      {view === "list" && (<>
      <input
        type="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Buscar por banda, código (UL-…) o teléfono"
        aria-label="Buscar reservas"
        className={`w-full md:w-96 ${adminInputClass}`}
      />
      {/* Pestañas de filtro */}
      <div className="flex flex-wrap gap-1.5 border-b border-tolex pb-3">
        {(
          [
            { id: "all", label: `Todas (${bookings.length})` },
            { id: "pending", label: `Pendientes (${stats.pendingCount})` },
            { id: "confirmed", label: `Confirmadas (${stats.confirmedCount})` },
            { id: "cancelled", label: "Canceladas / Tardías" },
            { id: "completed", label: "Completadas / No-show" },
          ] as { id: FilterTab; label: string }[]
        ).map((tab) => {
          const active = filterTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3.5 py-2 font-mono-specs text-xs uppercase tracking-[0.1em] border cursor-pointer transition-colors ${
                active
                  ? "border-bone bg-bone text-ink font-semibold"
                  : "border-tolex bg-ink-2 text-ash hover:text-bone"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Listado de Reservas en filas horizontales de consola (sin tarjetas genéricas) */}
      <div className="divide-y divide-tolex border-y border-tolex">
        {filteredBookings.length === 0 ? (
          <div className="py-12 text-center font-mono-specs text-xs text-ash">
            No hay reservas en esta vista.
          </div>
        ) : (
          filteredBookings.map((b) => {
            const info = extractDateAndHoursFromBooking(b);
            const dateHuman = formatBookingDateHuman(info.dateStr);
            const badge = STATUS_BADGE[b.status];
            const origin = getOrigin();

            const confirmWaUrl = buildStudioConfirmToBandUrl(b.phone, {
              bandName: b.band_name,
              dateLabel: dateHuman,
              startTime: info.startLabel,
              endTime: info.endLabel,
              hours: b.hours,
              total: b.total,
              code: b.code,
              statusUrl: `${origin}/reserva/${b.code}`,
            });

            const cancelWaUrl = buildStudioCancelToBandUrl(b.phone, {
              bandName: b.band_name,
              dateLabel: dateHuman,
              startTime: info.startLabel,
              endTime: info.endLabel,
              bookingUrl: `${origin}/reservar`,
            });

            return (
              <div
                key={b.id}
                className="py-6 px-3 sm:px-4 hover:bg-ink-2/70 transition-colors flex flex-col gap-4"
              >
                {/* Fila superior: Estado + Banda + Horario + Monto */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono-specs text-[11px]">
                      <span className={`border px-2 py-0.5 ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <Link
                        href={`/reserva/${b.code}`}
                        className="border border-tolex bg-ink px-2 py-0.5 text-bone hover:border-bone"
                        title="Abrir página pública de estado"
                      >
                        {b.code} ↗
                      </Link>
                      <span className="text-ash uppercase">
                        {b.source === "admin" ? "· MANUAL" : "· WEB"}
                      </span>
                      {b.google_event_id && (
                        <span
                          title={`Evento en Google Calendar: ${
                            b.status === "confirmed" || b.status === "completed"
                              ? "✅"
                              : "[PENDIENTE]"
                          } ${b.band_name}`}
                          className="border border-tolex bg-ink-3 px-2 py-0.5 text-[10px] text-bone"
                        >
                          GCAL:{" "}
                          {b.status === "confirmed" || b.status === "completed"
                            ? "✅"
                            : "[PENDIENTE]"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          runUpdate(b.id, { paid: !b.paid })
                        }
                        className={`border px-2 py-0.5 cursor-pointer transition-colors ${
                          b.paid
                            ? "border-bone bg-bone text-ink"
                            : "border-tolex bg-ink text-ash hover:border-bone"
                        }`}
                      >
                        {b.paid ? "PAGADO ✓" : "POR COBRAR"}
                      </button>
                    </div>

                    <h3 className="font-display-title text-2xl sm:text-3xl text-bone">
                      <span aria-hidden="true" className="inline-block w-4 h-4 mr-2 align-middle" style={{ backgroundColor: colorFor(bandColors, b.band_name) }} />
                      {b.band_name.toLowerCase()}
                    </h3>

                    <p className="font-mono-specs text-xs text-ash">
                      {b.contact_name ? `${b.contact_name} · ` : ""}
                      Tel/WA: <strong className="text-bone">{b.phone}</strong>
                      {b.notes ? ` · Nota banda: "${b.notes}"` : ""}
                    </p>
                  </div>

                  {/* Bloque derecho: Fecha, Hora y Total */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-5 border-l-2 border-bone pl-4 font-mono-specs">
                    <div>
                      <span className="block text-[10px] uppercase text-ash">
                        FECHA
                      </span>
                      <strong className="text-sm text-bone">{dateHuman}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-ash">
                        HORARIO ({b.hours} H)
                      </span>
                      <strong className="text-sm text-bone">
                        {info.startLabel} – {info.endLabel}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-ash">
                        TOTAL
                      </span>
                      <strong className="text-base text-bone">
                        ${b.total} MXN
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Fila inferior: Botones de acción operativa + WhatsApp directo a la banda */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-tolex/70">
                  <div className="flex flex-wrap items-center gap-2">
                    {b.status === "pending" && (
                      <button
                        type="button"
                        onClick={() =>
                          runUpdate(b.id, { status: "confirmed" })
                        }
                        className="bg-bone text-ink px-3.5 py-2 font-mono-specs text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer hover:opacity-90"
                      >
                        Confirmar horario ✅
                      </button>
                    )}

                    {(b.status === "pending" || b.status === "confirmed") && (
                      <a
                        href={confirmWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (b.status === "pending") {
                            runUpdate(b.id, { status: "confirmed" });
                          }
                        }}
                        className="inline-flex items-center gap-2 border border-bone bg-bone px-3.5 py-2 font-mono-specs text-xs font-semibold uppercase tracking-[0.1em] text-ink hover:opacity-90 transition-opacity"
                      >
                        <BrandIcon network="whatsapp" className="w-4 h-4 grayscale" />
                        <span>Avisar confirmación WA ↗</span>
                      </a>
                    )}

                    {b.status === "confirmed" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            runUpdate(b.id, {
                              status: "completed",
                              paid: true,
                            })
                          }
                          className="border border-tolex bg-ink px-3 py-2 font-mono-specs text-xs uppercase text-bone hover:border-bone cursor-pointer"
                        >
                          Completada ✓
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runUpdate(b.id, { status: "no_show" })
                          }
                          className="border border-tolex bg-ink px-3 py-2 font-mono-specs text-xs uppercase text-ash hover:border-bone hover:text-bone cursor-pointer"
                        >
                          No-show
                        </button>
                      </>
                    )}

                    {(b.status === "pending" || b.status === "confirmed") && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `¿Cancelar el ensayo de ${b.band_name}? El horario quedará libre.`,
                            )
                          ) {
                            runUpdate(b.id, { status: "cancelled" });
                          }
                        }}
                        className="border border-tolex bg-ink px-3 py-2 font-mono-specs text-xs uppercase text-ash hover:border-bone hover:text-bone cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}

                    {(b.status === "cancelled" ||
                      b.status === "late_cancel") && (
                      <a
                        href={cancelWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 border border-tolex bg-ink px-3 py-2 font-mono-specs text-xs uppercase text-ash hover:border-bone hover:text-bone"
                      >
                        <BrandIcon network="whatsapp" className="w-4 h-4 grayscale" />
                        <span>Enviar aviso cancelación WA ↗</span>
                      </a>
                    )}
                  </div>

                  {/* Nota interna de cabina + Eliminar */}
                  <div className="flex items-center gap-2">
                    {editingNoteId === b.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Nota interna de cabina..."
                          className="px-2.5 py-1.5 bg-ink border border-bone text-bone font-mono-specs text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            runUpdate(b.id, {
                              admin_notes: noteDraft.trim() || null,
                            });
                            setEditingNoteId(null);
                          }}
                          className="bg-bone text-ink px-2.5 py-1.5 font-mono-specs text-xs uppercase cursor-pointer"
                        >
                          Guardar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(b.id);
                          setNoteDraft(b.admin_notes ?? "");
                        }}
                        className="font-mono-specs text-xs text-ash hover:text-bone underline underline-offset-4 cursor-pointer"
                      >
                        {b.admin_notes
                          ? `Nota cabina: "${b.admin_notes}" (editar)`
                          : "+ Nota cabina"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => runDelete(b)}
                      title="Eliminar registro"
                      className="ml-2 font-mono-specs text-xs text-ash hover:text-bone cursor-pointer px-2 py-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      </>)}
    </div>
  );
}
