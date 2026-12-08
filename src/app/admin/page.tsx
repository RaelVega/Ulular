"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AgendaBoard } from "@/components/admin/AgendaBoard";
import {
  AdminAlert,
  AdminLinkButton,
  AdminPageHeader,
  AdminStats,
  type AdminStat,
} from "@/components/admin/ui";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { StudioIcon, type StudioIconName } from "@/components/ui/StudioIcon";
import { todayQueretaroDateStr } from "@/lib/agenda-grid";
import { buildBandColorMap, colorFor } from "@/lib/band-colors";
import {
  extractDateAndHoursFromBooking,
  formatBookingDateHuman,
} from "@/lib/bookings-engine";
import type { OpenHoursMap } from "@/lib/constants";
import { listAdminEvents, listBlackouts, listBookings, updateBooking } from "@/lib/data/admin";
import { fetchSiteSettings } from "@/lib/data/public";
import { splitEventsByDate } from "@/lib/events-store";
import type { BlackoutDateRow, BookingRow } from "@/lib/supabase/types";
import { buildStudioConfirmToBandUrl } from "@/lib/whatsapp";

const QUICK_ACTIONS: { icon: StudioIconName; label: string; href: string }[] = [
  { icon: "plus", label: "Reserva manual", href: "/admin/reservas?nueva=1" },
  { icon: "clock", label: "Bloquear horario", href: "/admin/reservas?bloquear=1" },
  { icon: "calendar", label: "Publicar evento", href: "/admin/eventos" },
];

/** Pendientes que se muestran en la consola; el resto, en Reservas. */
const PENDING_PREVIEW = 3;

function todayLong(): string {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Mexico_City",
  }).format(new Date());
}

export default function AdminHomePage() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [blackouts, setBlackouts] = useState<BlackoutDateRow[]>([]);
  const [openHours, setOpenHours] = useState<OpenHoursMap | undefined>(undefined);
  const [upcomingEventsCount, setUpcomingEventsCount] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      Promise.all([listBookings(), listBlackouts()])
        .then(([bks, bls]) => {
          if (!active) return;
          setBookings(bks);
          setBlackouts(bls);
        })
        .catch((err: unknown) =>
          active &&
          setActionError(
            err instanceof Error ? err.message : "No se pudieron cargar las reservas.",
          ),
        );
      listAdminEvents()
        .then((evs) => {
          if (active) setUpcomingEventsCount(splitEventsByDate(evs).upcoming.length);
        })
        .catch(() => {});
    };
    refresh();
    void fetchSiteSettings().then((s) => active && setOpenHours(s.openHours));
    window.addEventListener("ulular-bookings-updated", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      active = false;
      window.removeEventListener("ulular-bookings-updated", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const today = todayQueretaroDateStr();
  const bandColors = useMemo(() => buildBandColorMap(bookings), [bookings]);
  const pendingBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.status === "pending")
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    [bookings],
  );
  const todays = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            (b.status === "pending" || b.status === "confirmed" || b.status === "completed") &&
            extractDateAndHoursFromBooking(b).dateStr === today,
        )
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    [bookings, today],
  );
  const nextToday = todays.find((b) => Date.parse(b.ends_at) > Date.now());
  const unpaidConfirmed = bookings.filter(
    (b) => b.status === "confirmed" && !b.paid && Date.parse(b.starts_at) < Date.now() + 86_400_000,
  ).length;

  const confirmBooking = (id: string) => {
    setActionError(null);
    void updateBooking(id, { status: "confirmed" }).then((res) => {
      if (!res.ok) setActionError(res.error);
    });
  };

  const kpis: AdminStat[] = [
    {
      label: "Por confirmar",
      value: String(pendingBookings.length),
      hint: pendingBookings.length > 0 ? "Revisa abajo" : "Todo al día",
      strong: pendingBookings.length > 0,
    },
    {
      label: "Ensayos hoy",
      value: String(todays.length),
      hint: nextToday
        ? `Sigue: ${nextToday.band_name} ${extractDateAndHoursFromBooking(nextToday).startLabel}`
        : "Sin más ensayos hoy",
    },
    {
      label: "Por cobrar (24 h)",
      value: String(unpaidConfirmed),
      hint: "Confirmadas sin pago",
    },
    {
      label: "Eventos próximos",
      value: String(upcomingEventsCount),
      href: "/admin/eventos",
    },
  ];

  return (
    <div className="max-w-7xl space-y-8">
      {actionError && <AdminAlert onClose={() => setActionError(null)}>{actionError}</AdminAlert>}

      <AdminPageHeader
        eyebrow={`Hoy · ${todayLong()}`}
        title="hoy en la sala."
        actions={QUICK_ACTIONS.map((a, i) => (
          <AdminLinkButton key={a.label} href={a.href} variant={i === 0 ? "primary" : "secondary"}>
            <StudioIcon name={a.icon} className="w-4 h-4" />
            {a.label}
          </AdminLinkButton>
        ))}
      />

      <AdminStats items={kpis} />

      {/* Cola de pendientes: lo primero que hay que atender */}
      {pendingBookings.length > 0 && (
        <section className="border border-dashed border-bone/70 bg-ink-2" aria-label="Reservas por confirmar">
          <div className="flex items-center justify-between gap-3 border-b border-tolex px-4 py-3">
            <h2 className="font-display-title text-2xl text-bone">
              por confirmar <span className="text-ash">({pendingBookings.length})</span>
            </h2>
            <Link
              href="/admin/reservas?filtro=pending"
              className="font-mono-specs text-xs text-ash underline underline-offset-4 hover:text-bone"
            >
              Ver todas →
            </Link>
          </div>
          <ul className="divide-y divide-tolex">
            {pendingBookings.slice(0, PENDING_PREVIEW).map((b) => {
              const info = extractDateAndHoursFromBooking(b);
              const dateHuman = formatBookingDateHuman(info.dateStr);
              const origin = typeof window !== "undefined" ? window.location.origin : "";
              const waUrl = buildStudioConfirmToBandUrl(b.phone, {
                bandName: b.band_name,
                dateLabel: dateHuman,
                startTime: info.startLabel,
                endTime: info.endLabel,
                hours: b.hours,
                total: b.total,
                code: b.code,
                statusUrl: `${origin}/reserva/${b.code}`,
              });
              return (
                <li key={b.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-bone truncate flex items-center gap-2">
                      <span aria-hidden="true" className="w-3 h-3 shrink-0" style={{ backgroundColor: colorFor(bandColors, b.band_name) }} />
                      {b.band_name}
                    </p>
                    <p className="font-mono-specs text-xs text-ash">
                      {dateHuman} · {info.startLabel}–{info.endLabel} · ${b.total} · {b.code}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => confirmBooking(b.id)}
                      className="inline-flex items-center gap-2 h-11 px-4 bg-bone text-ink font-mono-specs text-xs font-semibold uppercase tracking-[0.08em] hover:opacity-90"
                    >
                      <BrandIcon network="whatsapp" className="w-4 h-4 grayscale" />
                      Confirmar y avisar
                    </a>
                    <button
                      type="button"
                      onClick={() => confirmBooking(b.id)}
                      className="h-11 px-3 border border-tolex bg-ink font-mono-specs text-xs uppercase text-bone hover:border-bone cursor-pointer"
                    >
                      Solo confirmar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {pendingBookings.length > PENDING_PREVIEW && (
            <Link
              href="/admin/reservas?filtro=pending"
              className="block border-t border-tolex px-4 py-3 font-mono-specs text-xs text-ash hover:text-bone"
            >
              + {pendingBookings.length - PENDING_PREVIEW} más por confirmar →
            </Link>
          )}
        </section>
      )}

      {/* Agenda semanal en vivo */}
      <AgendaBoard
        bookings={bookings}
        blackouts={blackouts}
        openHours={openHours}
        onError={setActionError}
      />
    </div>
  );
}
