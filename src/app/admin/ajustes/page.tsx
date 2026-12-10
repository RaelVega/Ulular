"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BrandIcon, type BrandNetwork } from "@/components/ui/BrandIcon";
import { StudioIcon } from "@/components/ui/StudioIcon";
import {
  canEditSettings,
  canManageReviews,
  canManageStaff,
  canViewPin,
  DEFAULT_OPERATIONAL_SETTINGS,
  type AdminSession,
  type OperationalSettings,
  type StaffMember,
} from "@/lib/bookings-store";
import {
  DEFAULT_MAX_DAYS_AHEAD,
  DEFAULT_OPEN_HOURS,
  SCHEDULE_DISPLAY,
  SOCIAL_LINKS,
  type DayKey,
  type SocialLinksConfig,
} from "@/lib/constants";
import {
  addStaffMember,
  listStaff,
  loadAdminSettings,
  addReview,
  deleteReview,
  listAdminReviews,
  removeStaffMember,
  updateStaffRole,
  saveAdminSettings,
} from "@/lib/data/admin";
import { resolveAdminAuth } from "@/lib/data/auth";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { type GoogleReview } from "@/lib/reviews-store";
import {
  AdminButton,
  AdminLinkButton,
  AdminPageHeader,
} from "@/components/admin/ui";
import { STAFF_ROLE_HINT, STAFF_ROLE_LABEL, type StaffRole } from "@/lib/supabase/types";

export default function AdminAjustesPage() {
  const [session, setSession] = useState<AdminSession | null>(null);
  const [links, setLinks] = useState<SocialLinksConfig>(SOCIAL_LINKS);
  const [opSettings, setOpSettings] = useState<OperationalSettings>(
    DEFAULT_OPERATIONAL_SETTINGS,
  );
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>("admin");
  const [reviewsList, setReviewsList] = useState<GoogleReview[]>([]);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewsLive, setReviewsLive] = useState<boolean | null>(null);
  const [newRevUrl, setNewRevUrl] = useState("");
  const [newRevAuthor, setNewRevAuthor] = useState("");
  const [newRevRating, setNewRevRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [newRevDate, setNewRevDate] = useState(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date()),
  );
  const [newRevRelative, setNewRevRelative] = useState("");
  const [newRevText, setNewRevText] = useState("");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [staffError, setStaffError] = useState<string | null>(null);
  // El PIN de cabina solo existe en modo demo; con Supabase se entra con Google.
  const demoMode = !isSupabaseConfigured();
  const [gcalStatus, setGcalStatus] = useState<{
    configured: boolean;
    mode: string;
    serviceAccountEmail: string;
    calendarId: string;
  } | null>(null);

  const reloadStaff = () => {
    listStaff()
      .then(setStaffList)
      .catch((err: unknown) =>
        setStaffError(err instanceof Error ? err.message : "No se pudo cargar el equipo."),
      );
  };

  useEffect(() => {
    void resolveAdminAuth().then((state) =>
      setSession(state.status === "authorized" ? state.session : null),
    );
    loadAdminSettings()
      .then(({ settings, socialLinks }) => {
        setOpSettings(settings);
        setLinks(socialLinks);
      })
      .catch((err: unknown) =>
        setSaveError(err instanceof Error ? err.message : "No se pudieron cargar los ajustes."),
      );
    reloadStaff();
    reloadReviews();
    fetch("/api/reviews/google")
      .then((r) => r.json())
      .then((d: { mode?: string }) => setReviewsLive(d.mode === "live"))
      .catch(() => setReviewsLive(false));
    fetch("/api/calendar/status")
      .then((r) => r.json())
      .then((d) => setGcalStatus(d))
      .catch(() => {});
  }, []);

  const role = session?.role;
  const isReadOnly = role === "admin";
  const userCanEdit = canEditSettings(role);
  const userCanManageStaff = canManageStaff(role);
  const userCanViewPin = canViewPin(role);
  const userCanManageReviews = canManageReviews(role);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!userCanEdit) return;
    setSaveError(null);
    const res = await saveAdminSettings(opSettings, links);
    if (!res.ok) {
      setSaveError(res.error);
      return;
    }
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3000);
  };

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!userCanManageStaff) return;
    setStaffError(null);
    const email = newStaffEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setStaffError("Escribe un correo de Gmail válido.");
      return;
    }
    // Solo un developer puede dar de alta a otro developer (también lo exige RLS).
    if (newStaffRole === "developer" && role !== "developer") {
      setStaffError("Solo un developer puede dar de alta a otro developer.");
      return;
    }
    const res = await addStaffMember({
      email,
      name: newStaffName.trim() || email.split("@")[0] || "Staff",
      role: newStaffRole,
    });
    if (!res.ok) {
      setStaffError(res.error);
      return;
    }
    reloadStaff();
    setNewStaffEmail("");
    setNewStaffName("");
  };

  const handleRemoveStaff = async (id: string) => {
    if (!userCanManageStaff) return;
    const target = staffList.find((s) => s.id === id);
    if (!target) return;
    // Solo un developer puede revocar a un developer
    if (target.role === "developer" && role !== "developer") return;
    if (target.email.toLowerCase() === session?.email.toLowerCase()) {
      setStaffError("No puedes quitarte a ti mismo del equipo.");
      return;
    }
    if (
      !window.confirm(
        `¿Quitar a ${target.name || target.email} del equipo? Ya no podrá entrar al panel.`,
      )
    ) {
      return;
    }
    setStaffError(null);
    const res = await removeStaffMember(target.email);
    if (!res.ok) {
      setStaffError(res.error);
      return;
    }
    reloadStaff();
  };

  const handleChangeRole = async (id: string, nextRole: StaffRole) => {
    if (!userCanManageStaff) return;
    const target = staffList.find((s) => s.id === id);
    if (!target || target.role === nextRole) return;
    if (target.email.toLowerCase() === session?.email.toLowerCase()) {
      setStaffError("No puedes cambiar tu propio rol.");
      return;
    }
    if ((target.role === "developer" || nextRole === "developer") && role !== "developer") return;
    setStaffError(null);
    const res = await updateStaffRole(target.email, nextRole);
    if (!res.ok) {
      setStaffError(res.error);
      return;
    }
    reloadStaff();
  };

  // Horario de apertura editable: un rango por día; sin rango = solo con cita.
  const openHours = opSettings.openHours ?? DEFAULT_OPEN_HOURS;
  const setDayHours = (day: DayKey, range: [string, string] | null) =>
    setOpSettings({
      ...opSettings,
      openHours: { ...openHours, [day]: range ? [range] : [] },
    });

  function reloadReviews() {
    listAdminReviews()
      .then((list) => {
        setReviewsList(list);
        setReviewsError(null);
      })
      .catch((err: unknown) =>
        setReviewsError(err instanceof Error ? err.message : "No se pudieron cargar las reseñas."),
      );
  }

  const handleAddReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!userCanManageReviews) return;
    setReviewsError(null);
    const res = await addReview({
      authorName: newRevAuthor,
      rating: newRevRating,
      text: newRevText,
      publishedAt: newRevDate,
      relativeTimeLabel: newRevRelative,
      sourceUrl: newRevUrl,
    });
    if (!res.ok) {
      setReviewsError(res.error);
      return;
    }
    setNewRevAuthor("");
    setNewRevText("");
    setNewRevRelative("");
    setNewRevUrl("");
    reloadReviews();
  };

  const handleRemoveReview = async (id: string) => {
    if (!userCanManageReviews) return;
    const target = reviewsList.find((r) => r.id === id);
    if (!window.confirm(`¿Borrar la reseña de ${target?.authorName ?? "este autor"}? Ya no se mostrará en el sitio.`)) {
      return;
    }
    const res = await deleteReview(id);
    if (!res.ok) {
      setReviewsError(res.error);
      return;
    }
    reloadReviews();
  };

  return (
    <div className="max-w-5xl space-y-12">
      <AdminPageHeader
        eyebrow={
          role === "developer"
            ? "Ajustes · Desarrollador"
            : role === "superadmin"
              ? "Ajustes · Administrador"
              : "Ajustes · Staff (solo lectura)"
        }
        title="ajustes y equipo."
        actions={
          <AdminLinkButton href="/#redes" variant="quiet">
            <StudioIcon name="external" className="w-4 h-4" />
            Ver en el sitio
          </AdminLinkButton>
        }
      />

      {/* BANNER INFORMATIVO PARA MODO SOLO LECTURA (ADMIN) */}
      {isReadOnly && (
        <div className="p-4 border border-tolex bg-ink-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span aria-hidden="true">◷</span>
            <span className="font-mono-specs text-xs text-bone font-semibold">
              Staff · solo lectura
            </span>
          </div>
          <p className="font-mono-specs text-[11px] text-ash">
            Puedes consultar las tarifas y la lista de personal, pero la edición
            está reservada para Administrador y Desarrollador.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-10">
        {/* 1. PARÁMETROS OPERATIVOS DE LA SALA */}
        <div>
          <p className="font-label-caps text-ash pb-3 border-b border-tolex">
            Reglas de la sala
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                Precio por hora ($ MXN)
              </span>
              <input
                type="number"
                disabled={!userCanEdit}
                min={50}
                step={10}
                value={opSettings.pricePerHour}
                onChange={(e) =>
                  setOpSettings({
                    ...opSettings,
                    pricePerHour: Number(e.target.value) || 150,
                  })
                }
                className="min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                Mínimo de horas por ensayo
              </span>
              <input
                type="number"
                disabled={!userCanEdit}
                min={1}
                max={6}
                value={opSettings.minHours}
                onChange={(e) =>
                  setOpSettings({
                    ...opSettings,
                    minHours: Number(e.target.value) || 1,
                  })
                }
                className="min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                Anticipación cancelación (h)
              </span>
              <input
                type="number"
                disabled={!userCanEdit}
                min={1}
                max={72}
                value={opSettings.cancelNoticeHours}
                onChange={(e) =>
                  setOpSettings({
                    ...opSettings,
                    cancelNoticeHours: Number(e.target.value) || 24,
                  })
                }
                className="min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                Vigencia apartado pendiente (h)
              </span>
              <input
                type="number"
                disabled={!userCanEdit}
                min={1}
                max={72}
                value={opSettings.pendingTtlHours}
                onChange={(e) =>
                  setOpSettings({
                    ...opSettings,
                    pendingTtlHours: Number(e.target.value) || 24,
                  })
                }
                className="min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                WhatsApp Sala (con lada 52)
              </span>
              <input
                type="text"
                disabled={!userCanEdit}
                value={opSettings.whatsappNumber}
                onChange={(e) =>
                  setOpSettings({
                    ...opSettings,
                    whatsappNumber: e.target.value,
                  })
                }
                className="min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                Reservas en línea hasta (días)
              </span>
              <input
                type="number"
                disabled={!userCanEdit}
                min={7}
                max={180}
                step={1}
                value={opSettings.maxDaysAhead ?? DEFAULT_MAX_DAYS_AHEAD}
                onChange={(e) =>
                  setOpSettings({
                    ...opSettings,
                    maxDaysAhead: Math.min(180, Math.max(7, Number(e.target.value) || DEFAULT_MAX_DAYS_AHEAD)),
                  })
                }
                className="min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </label>

            {demoMode && (
            <label className="flex flex-col gap-1.5">
              <span className="font-label-caps text-xs text-bone">
                Clave / PIN de acceso a Cabina Admin (solo modo demo)
              </span>
              {userCanViewPin ? (
                <input
                  type="text"
                  value={opSettings.adminAccessPin}
                  onChange={(e) =>
                    setOpSettings({
                      ...opSettings,
                      adminAccessPin: e.target.value,
                    })
                  }
                  placeholder="ulular2026"
                  className="min-h-[44px] px-3 bg-ink-2 border border-bone/60 text-bone font-mono-specs text-sm focus:border-bone"
                />
              ) : (
                <input
                  type="password"
                  disabled
                  value="••••••••••"
                  className="min-h-[44px] px-3 bg-ink border border-tolex text-ash font-mono-specs text-sm opacity-60 cursor-not-allowed"
                  title="Oculto por seguridad: solo Administrador y Desarrollador"
                />
              )}
            </label>
            )}
          </div>

          <div className="pt-6">
            <p className="font-label-caps text-xs text-bone">Horario de apertura</p>
            <p className="mt-1 font-mono-specs text-[11px] text-ash">
              Un día «Cerrado» solo se puede reservar por WhatsApp (como los lunes). Se refleja en
              la página de reservar, en la portada y en Google.
            </p>
            <div className="mt-3 divide-y divide-tolex border-y border-tolex">
              {SCHEDULE_DISPLAY.map((day) => {
                const range = openHours[day.key]?.[0];
                const open = Boolean(range);
                const hourOptions = Array.from({ length: 17 }, (_, i) => `${String(i + 7).padStart(2, "0")}:00`);
                return (
                  <div
                    key={day.key}
                    className="py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono-specs text-xs"
                  >
                    <span className="w-24 text-bone">{day.fullLabel}</span>
                    <label className="inline-flex items-center gap-2 text-ash">
                      <input
                        type="checkbox"
                        disabled={!userCanEdit}
                        checked={open}
                        onChange={(e) =>
                          setDayHours(day.key, e.target.checked ? ["17:00", "23:00"] : null)
                        }
                        className="h-4 w-4 accent-[var(--color-accent)]"
                      />
                      {open ? "Abierto" : "Cerrado (solo WhatsApp)"}
                    </label>
                    {open && range && (
                      <span className="inline-flex items-center gap-2">
                        <select
                          aria-label={`${day.fullLabel}: abre a las`}
                          disabled={!userCanEdit}
                          value={range[0]}
                          onChange={(e) => setDayHours(day.key, [e.target.value, range[1]])}
                          className="min-h-[40px] px-2 bg-ink-2 border border-tolex text-bone"
                        >
                          {hourOptions.slice(0, -1).map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                        <span className="text-ash">a</span>
                        <select
                          aria-label={`${day.fullLabel}: cierra a las`}
                          disabled={!userCanEdit}
                          value={range[1]}
                          onChange={(e) => setDayHours(day.key, [range[0], e.target.value])}
                          className="min-h-[40px] px-2 bg-ink-2 border border-tolex text-bone"
                        >
                          {hourOptions
                            .filter((h) => h > range[0])
                            .map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                        </select>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. REDES SOCIALES ULULAR SALA DE ENSAYO */}
        <div>
          <p className="font-label-caps text-ash pb-3 border-b border-tolex">
            Redes Sociales · Ulular Sala de Ensayo
          </p>
          <div className="divide-y divide-tolex border-b border-tolex">
            <SocialFieldRow
              network="instagram"
              label="Instagram"
              value={links.instagram}
              disabled={!userCanEdit}
              onChange={(v) => setLinks({ ...links, instagram: v })}
              placeholder="https://www.instagram.com/ulularsala/"
            />
            <SocialFieldRow
              network="facebook"
              label="Facebook"
              value={links.facebook}
              disabled={!userCanEdit}
              onChange={(v) => setLinks({ ...links, facebook: v })}
              placeholder="https://www.facebook.com/ulularsaladeensayo/"
            />
            <SocialFieldRow
              network="youtube"
              label="YouTube (Live Sessions)"
              value={links.youtube}
              disabled={!userCanEdit}
              onChange={(v) => setLinks({ ...links, youtube: v })}
              placeholder="https://www.youtube.com/@ulularsala"
            />
            <SocialFieldRow
              network="tiktok"
              label="TikTok"
              value={links.tiktok}
              disabled={!userCanEdit}
              onChange={(v) => setLinks({ ...links, tiktok: v })}
              placeholder="https://www.tiktok.com/@ulularsala"
            />
            <SocialFieldRow
              network="maps"
              label="Google Maps"
              value={links.maps}
              disabled={!userCanEdit}
              onChange={(v) => setLinks({ ...links, maps: v })}
              placeholder="https://share.google/cNvsrMu7Aymr1UVTx"
            />
            <SocialFieldRow
              network="maps"
              label="Google Maps · dejar reseña"
              value={links.mapsReview ?? ""}
              disabled={!userCanEdit}
              onChange={(v) => setLinks({ ...links, mapsReview: v })}
              placeholder="Enlace «Escribir una reseña» (opcional)"
            />
          </div>
        </div>

        {/* BOTÓN GUARDAR (SOLO PARA DEVELOPER / SUPERADMIN) */}
        {userCanEdit && (
          <div className="flex items-center justify-between gap-4 pt-4">
            <AdminButton type="submit" variant="primary">
              Guardar ajustes y redes
            </AdminButton>
            {saved && (
              <span className="font-mono-specs text-xs text-bone animate-fade">
                ✓ Ajustes guardados correctamente
              </span>
            )}
            {saveError && (
              <span role="alert" className="font-mono-specs text-xs text-bone">
                ▪ {saveError}
              </span>
            )}
          </div>
        )}
      </form>

      {/* 3. ESTADO DE SINCRONIZACIÓN GOOGLE CALENDAR */}
      <div className="pt-8 border-t border-tolex space-y-4">
        <div>
          <p className="font-label-caps text-ash">
            Google Calendar API · Estado de Conexión
          </p>
          <h2 className="font-display-title text-2xl sm:text-3xl mt-1">
            sincronización con google calendar.
          </h2>
        </div>

        <div className="border border-tolex bg-ink-2 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <span className="font-mono-specs text-[10px] text-ash block uppercase">
              Estado API
            </span>
            <span
              className={`font-mono-specs text-xs font-bold ${
                gcalStatus?.configured ? "text-bone" : "text-ash"
              }`}
            >
              {gcalStatus?.configured ? "● CONECTADO" : "○ MODO LOCAL / DEMO"}
            </span>
          </div>

          <div>
            <span className="font-mono-specs text-[10px] text-ash block uppercase">
              Modo Operativo
            </span>
            <span className="font-mono-specs text-xs text-bone">
              {gcalStatus?.mode === "service_account_live"
                ? "Service Account Activa"
                : "Mock de Desarrollo"}
            </span>
          </div>

          <div className="sm:col-span-2">
            <span className="font-mono-specs text-[10px] text-ash block uppercase">
              ID Calendario Destino
            </span>
            <span className="font-mono-specs text-xs text-bone truncate block">
              {gcalStatus?.calendarId || opSettings.googleCalendarId}
            </span>
          </div>
        </div>
      </div>

      {/* 4. EQUIPO Y ROLES DE ACCESO */}
      <div className="pt-8 border-t border-tolex space-y-6">
        <div>
          <p className="font-label-caps text-ash">
            Permisos · Desarrollador · Administrador · Staff
          </p>
          <h2 className="font-display-title text-2xl sm:text-3xl mt-1">
            equipo y roles de acceso.
          </h2>
          <p className="text-xs text-ash mt-1">
            {userCanManageStaff
              ? "Solo los correos registrados pueden acceder al panel. Los roles determinan qué acciones y ajustes pueden modificar."
              : "Lista de personal autorizado (modo consulta)."}
          </p>
        </div>

        {staffError && (
          <p
            role="alert"
            className="p-3 border border-bone/60 bg-ink font-mono-specs text-xs text-bone"
          >
            ▪ {staffError}
          </p>
        )}

        {/* Formulario solo visible si tiene permisos de gestión */}
        {userCanManageStaff && (
          <form
            onSubmit={handleAddStaff}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 border border-tolex bg-ink-2 p-4"
          >
            <label className="sm:col-span-5 flex flex-col gap-1">
              <span className="font-label-caps text-[11px] text-bone">
                Correo Gmail
              </span>
              <input
                type="email"
                required
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                placeholder="nuevo.staff@gmail.com"
                className="min-h-[42px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
              />
            </label>

            <label className="sm:col-span-3 flex flex-col gap-1">
              <span className="font-label-caps text-[11px] text-bone">
                Nombre
              </span>
              <input
                type="text"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="Nombre o puesto"
                className="min-h-[42px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
              />
            </label>

            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="font-label-caps text-[11px] text-bone">Rol</span>
              <select
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                className="min-h-[42px] px-2 bg-ink border border-tolex text-bone font-mono-specs text-xs uppercase"
              >
                <option value="admin">{STAFF_ROLE_LABEL.admin}</option>
                <option value="superadmin">{STAFF_ROLE_LABEL.superadmin}</option>
                {role === "developer" && (
                  <option value="developer">{STAFF_ROLE_LABEL.developer}</option>
                )}
              </select>
              <span className="font-mono-specs text-[10px] text-ash normal-case">
                {STAFF_ROLE_HINT[newStaffRole]}
              </span>
            </label>

            <div className="sm:col-span-2">
              <AdminButton
                type="submit"
                variant="primary"
                className="w-full"
              >
                Autorizar
              </AdminButton>
            </div>
          </form>
        )}

        <div className="divide-y divide-tolex border-y border-tolex">
          {staffList.map((member) => {
            const canRevokeThis =
              userCanManageStaff &&
              member.email.toLowerCase() !== session?.email?.toLowerCase() &&
              (role === "developer" || member.role !== "developer");

            const badgeStyle =
              member.role === "developer"
                ? "border-bone bg-bone text-ink font-bold"
                : member.role === "superadmin"
                  ? "border-bone/70 text-bone bg-ink-3 font-semibold"
                  : "border-tolex bg-ink-2 text-ash";

            return (
              <div
                key={member.id}
                className="py-3.5 px-2 flex items-center justify-between gap-4 font-mono-specs text-xs"
              >
                <div className="min-w-0">
                  <strong className="text-bone">{member.email}</strong>{" "}
                  <span className="text-ash">· {member.name}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {canRevokeThis && member.role !== "developer" ? (
                    <select
                      aria-label={`Rol de ${member.name || member.email}`}
                      value={member.role}
                      onChange={(e) => handleChangeRole(member.id, e.target.value as StaffRole)}
                      className="border border-tolex bg-ink-2 text-bone px-2 py-1 text-[11px] uppercase tracking-wider cursor-pointer"
                    >
                      <option value="admin">{STAFF_ROLE_LABEL.admin}</option>
                      <option value="superadmin">{STAFF_ROLE_LABEL.superadmin}</option>
                      {role === "developer" && (
                        <option value="developer">{STAFF_ROLE_LABEL.developer}</option>
                      )}
                    </select>
                  ) : (
                    <span
                      className={`border px-2 py-0.5 text-[10px] uppercase tracking-wider ${badgeStyle}`}
                    >
                      {STAFF_ROLE_LABEL[member.role]}
                    </span>
                  )}
                  {canRevokeThis && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStaff(member.id)}
                      className="text-ash hover:text-bone cursor-pointer"
                    >
                      Revocar ✕
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. RESEÑAS DE GOOGLE MAPS (ORDENADAS DE MÁS ESTRELLAS A MENOS Y MÁS RECIENTES) */}
      <div className="pt-8 border-t border-tolex space-y-6">
        <div>
          <p className="font-label-caps text-ash">Reseñas reales de Google Maps</p>
          <h2 className="font-display-title text-2xl sm:text-3xl mt-1">
            reseñas de google maps.
          </h2>
          <p className="text-xs text-ash mt-1">
            Copia aquí reseñas <strong className="text-bone">reales</strong> de la ficha de Google
            Maps de la sala; las ven todos los visitantes. Se ordenan de más estrellas a menos y de
            la más reciente a la más antigua. Si no hay ninguna, el sitio invita a leerlas en Google
            Maps.
          </p>
          <p className="mt-3 font-mono-specs text-[11px] text-ash">
            Conexión automática con Google:{" "}
            <strong className="text-bone">
              {reviewsLive === null
                ? "revisando…"
                : reviewsLive
                  ? "● activa (las reseñas de Google se suman solas)"
                  : "○ no configurada (se activa con la clave de Maps en el servidor)"}
            </strong>
          </p>
        </div>

        {reviewsError && (
          <p role="alert" className="font-mono-specs text-xs border-l-2 border-danger border-dashed pl-3 py-1 text-bone">
            ▪ {reviewsError}
          </p>
        )}

        {userCanManageReviews && (
          <>
            <form
              onSubmit={handleAddReview}
              className="border border-tolex bg-ink-2 p-4 space-y-4"
            >
              <p className="font-mono-specs text-xs text-bone uppercase tracking-[0.14em]">
                + Agregar reseña de Google Maps
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <label className="sm:col-span-4 flex flex-col gap-1">
                  <span className="font-label-caps text-[11px] text-bone">
                    Autor (Nombre en Google Maps)
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newRevAuthor}
                    onChange={(e) => setNewRevAuthor(e.target.value)}
                    placeholder="Como aparece en Google Maps"
                    className="min-h-[40px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
                  />
                </label>

                <label className="sm:col-span-2 flex flex-col gap-1">
                  <span className="font-label-caps text-[11px] text-bone">
                    Estrellas
                  </span>
                  <select
                    value={newRevRating}
                    onChange={(e) =>
                      setNewRevRating(
                        Number(e.target.value) as 1 | 2 | 3 | 4 | 5,
                      )
                    }
                    className="min-h-[40px] px-2 bg-ink border border-tolex text-bone font-mono-specs text-xs"
                  >
                    <option value={5}>5 ★</option>
                    <option value={4}>4 ★</option>
                    <option value={3}>3 ★</option>
                    <option value={2}>2 ★</option>
                    <option value={1}>1 ★</option>
                  </select>
                </label>

                <label className="sm:col-span-3 flex flex-col gap-1">
                  <span className="font-label-caps text-[11px] text-bone">
                    Fecha (para orden reciente)
                  </span>
                  <input
                    type="date"
                    value={newRevDate}
                    onChange={(e) => setNewRevDate(e.target.value)}
                    className="min-h-[40px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
                  />
                </label>

                <label className="sm:col-span-3 flex flex-col gap-1">
                  <span className="font-label-caps text-[11px] text-bone">
                    Etiqueta de tiempo
                  </span>
                  <input
                    type="text"
                    value={newRevRelative}
                    maxLength={40}
                    onChange={(e) => setNewRevRelative(e.target.value)}
                    placeholder="Ej. Hace 2 semanas"
                    className="min-h-[40px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-label-caps text-[11px] text-bone block mb-1">
                  Comentario de la reseña
                </span>
                <textarea
                  required
                  rows={2}
                  maxLength={1500}
                  value={newRevText}
                  onChange={(e) => setNewRevText(e.target.value)}
                  placeholder="Copia el texto tal cual aparece en Google Maps"
                  className="w-full p-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
                />
              </label>

              <label className="block">
                <span className="font-label-caps text-[11px] text-bone block mb-1">
                  Enlace a la reseña (opcional)
                </span>
                <input
                  type="url"
                  value={newRevUrl}
                  onChange={(e) => setNewRevUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/…"
                  className="w-full min-h-[40px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-xs"
                />
              </label>

              <div className="flex justify-end">
                <AdminButton type="submit" variant="primary">
                  Guardar reseña
                </AdminButton>
              </div>
            </form>
          </>
        )}

        {reviewsList.length === 0 && !reviewsError && (
          <p className="font-mono-specs text-xs text-ash">Todavía no hay reseñas cargadas.</p>
        )}

        <div className="divide-y divide-tolex border-y border-tolex">
          {reviewsList.map((rev) => (
            <div
              key={rev.id}
              className="py-3.5 px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono-specs text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-bone font-bold">{rev.rating} ★</span>
                  <strong className="text-bone">{rev.authorName}</strong>
                  <span className="text-ash">· {rev.relativeTimeLabel}</span>
                </div>
                <p className="text-ash text-[11px] line-clamp-2">“{rev.text}”</p>
              </div>
              {userCanManageReviews && (
                <button
                  type="button"
                  onClick={() => handleRemoveReview(rev.id)}
                  className="text-ash hover:text-bone cursor-pointer shrink-0 self-end sm:self-center"
                >
                  Eliminar ✕
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SocialFieldRow({
  network,
  label,
  value,
  disabled,
  onChange,
  placeholder,
}: {
  network: BrandNetwork;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
      <span className="sm:col-span-4 flex items-center gap-3 font-label-caps text-xs text-bone">
        <BrandIcon network={network} className="w-5 h-5 grayscale" />
        <span>{label}</span>
      </span>
      <input
        type="url"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="sm:col-span-8 w-full min-h-[44px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-sm focus:border-bone disabled:opacity-60 disabled:cursor-not-allowed"
      />
    </label>
  );
}
