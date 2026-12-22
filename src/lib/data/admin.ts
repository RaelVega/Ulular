/**
 * Datos del panel admin (navegador). Misma interfaz en los dos modos:
 * - Supabase: cliente del navegador con la sesión de Google del staff; las
 *   políticas RLS (`is_staff()`, `is_superadmin()`) deciden qué se permite.
 * - Demo: `localStorage` (ver `bookings-store.ts` / `events-store.ts`).
 *
 * Tras cada cambio se emite el mismo evento de siempre (`ulular-*-updated`)
 * para que el layout y las demás vistas se refresquen.
 */
import { DEFAULT_EVENTS, type SocialLinksConfig, type UlularEvent } from "../constants";
import {
  buildQueretaroIso,
  calculateBookingTotal,
  generateBookingCode,
} from "../bookings-engine";
import {
  addBlackoutRange,
  createNewBooking,
  deleteBookingById,
  loadOperationalSettings,
  loadStoredBlackouts,
  loadStoredBookings,
  loadStoredStaffList,
  removeBlackoutRange,
  saveOperationalSettings,
  saveStoredStaffList,
  triggerCalendarSyncForBooking,
  updateBookingAdmin,
  type OperationalSettings,
  type StaffMember,
} from "../bookings-store";
import {
  loadStoredEvents,
  loadStoredSocialLinks,
  saveStoredEvents,
  saveStoredSocialLinks,
} from "../events-store";
import {
  blobToDataUrl,
  FLYERS_BUCKET,
  flyerStoragePath,
  flyerThumbPath,
  newFlyerPath,
  type CompressedFlyer,
} from "../flyers";
import { createSupabaseBrowserClient } from "../supabase/client";
import { isSupabaseConfigured } from "../supabase/config";
import type {
  BlackoutDateRow,
  BookingRow,
  BookingStatus,
  EventRow,
  StaffMemberRow,
  StaffRole,
} from "../supabase/types";
import {
  eventRowToUlularEvent,
  normalizeBookingRow,
  operationalToSettingsPatch,
  settingsRowToSiteSettings,
  ulularEventToEventRow,
} from "./mappers";
import type { DataResult } from "./public";
import {
  loadStoredGoogleReviews,
  REVIEW_AUTHOR_MAX,
  REVIEW_TEXT_MAX,
  reviewRowToGoogleReview,
  saveStoredGoogleReviews,
  type GoogleReview,
  type ReviewRow,
} from "../reviews-store";

function emit(name: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(name));
}

function errorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err) {
    const msg = String((err as { message: unknown }).message);
    if (msg) return msg;
  }
  return fallback;
}

// ─── Reservas ───────────────────────────────────────────────────────────────

export async function listBookings(): Promise<BookingRow[]> {
  if (!isSupabaseConfigured()) return loadStoredBookings();
  const supabase = createSupabaseBrowserClient();
  // Libera `pending` vencidas antes de listar (la función exige staff).
  await supabase.rpc("expire_stale_pending_bookings");
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .order("starts_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as BookingRow[]).map(normalizeBookingRow);
}

/** Pide al servidor que sincronice Google Calendar (no lanza). */
export async function requestCalendarSync(
  booking: BookingRow,
): Promise<{ ok: boolean; mode?: "live" | "simulated"; summary?: string }> {
  if (!isSupabaseConfigured()) return triggerCalendarSyncForBooking(booking);
  try {
    const res = await fetch("/api/calendar/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id }),
    });
    const data = (await res.json()) as {
      ok: boolean;
      mode?: "live" | "simulated";
      summary?: string;
    };
    emit("ulular-bookings-updated");
    return data;
  } catch {
    return { ok: false };
  }
}

export interface AdminBookingInput {
  bandName: string;
  contactName?: string;
  phone: string;
  dateStr: string;
  startHour: number;
  hours: number;
  notes?: string;
  adminNotes?: string;
  status?: BookingStatus;
  paid?: boolean;
  pricePerHour: number;
}

export async function createAdminBooking(
  input: AdminBookingInput,
): Promise<DataResult<{ booking: BookingRow }>> {
  if (!isSupabaseConfigured()) {
    return createNewBooking({ ...input, source: "admin" });
  }
  const startsAt = buildQueretaroIso(input.dateStr, input.startHour);
  const endsAt = buildQueretaroIso(input.dateStr, input.startHour + input.hours);
  if (
    !Number.isInteger(input.hours) ||
    input.hours < 1 ||
    !(Date.parse(endsAt) > Date.parse(startsAt))
  ) {
    return { ok: false, error: "La fecha u horario de la reserva no es válido." };
  }
  const supabase = createSupabaseBrowserClient();
  const row = {
    band_name: input.bandName.trim(),
    contact_name: input.contactName?.trim() || null,
    phone: input.phone.replace(/\D/g, ""),
    starts_at: startsAt,
    ends_at: endsAt,
    total: calculateBookingTotal(input.hours, input.pricePerHour),
    paid: input.paid ?? false,
    status: input.status ?? "confirmed",
    notes: input.notes?.trim() || null,
    admin_notes: input.adminNotes?.trim() || null,
    source: "admin" as const,
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabase
      .from("bookings")
      .insert({ ...row, code: generateBookingCode() })
      .select("*")
      .single();
    if (!error && data) {
      const booking = normalizeBookingRow(data as BookingRow);
      emit("ulular-bookings-updated");
      void requestCalendarSync(booking);
      return { ok: true, booking };
    }
    if (error?.code === "23P01") {
      return { ok: false, error: "Ese horario se cruza con otra reserva activa." };
    }
    if (error?.code !== "23505") {
      return { ok: false, error: errorMessage(error, "No se pudo guardar la reserva.") };
    }
  }
  return { ok: false, error: "No se pudo generar un código único. Intenta de nuevo." };
}

export type BookingPatch = Partial<
  Pick<
    BookingRow,
    "status" | "paid" | "admin_notes" | "band_name" | "phone" | "contact_name"
  >
>;

export async function updateBooking(
  id: string,
  patch: BookingPatch,
): Promise<DataResult<{ booking: BookingRow }>> {
  if (!isSupabaseConfigured()) {
    const booking = updateBookingAdmin(id, patch);
    return booking ? { ok: true, booking } : { ok: false, error: "Reserva no encontrada." };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("bookings")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) {
    return {
      ok: false,
      error:
        error.code === "23P01"
          ? "No se puede reactivar: el horario ya lo tomó otra reserva."
          : errorMessage(error, "No se pudo actualizar la reserva."),
    };
  }
  if (!data) return { ok: false, error: "Reserva no encontrada o sin permiso." };
  const booking = normalizeBookingRow(data as BookingRow);
  emit("ulular-bookings-updated");
  void requestCalendarSync(booking);
  return { ok: true, booking };
}

export async function deleteBooking(booking: BookingRow): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    deleteBookingById(booking.id);
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  // Primero se cancela y sincroniza para quitar el evento de Google Calendar.
  if (booking.google_event_id && (booking.status === "pending" || booking.status === "confirmed")) {
    await supabase.from("bookings").update({ status: "cancelled" }).eq("id", booking.id);
    await requestCalendarSync(booking);
  }
  const { error } = await supabase.from("bookings").delete().eq("id", booking.id);
  if (error) return { ok: false, error: errorMessage(error, "No se pudo eliminar.") };
  emit("ulular-bookings-updated");
  return { ok: true };
}

// ─── Bloqueos de horario ────────────────────────────────────────────────────

export async function listBlackouts(): Promise<BlackoutDateRow[]> {
  if (!isSupabaseConfigured()) return loadStoredBlackouts();
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("blackout_dates")
    .select("*")
    .order("starts_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as BlackoutDateRow[];
}

export async function addBlackout(params: {
  dateStr: string;
  startHour: number;
  endHour: number;
  reason: string;
}): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    addBlackoutRange(params);
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("blackout_dates").insert({
    starts_at: buildQueretaroIso(params.dateStr, params.startHour),
    ends_at: buildQueretaroIso(params.dateStr, params.endHour),
    reason: params.reason.trim() || "Bloqueo operativo",
  });
  if (error) return { ok: false, error: errorMessage(error, "No se pudo bloquear.") };
  emit("ulular-bookings-updated");
  return { ok: true };
}

export async function removeBlackout(id: number): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    removeBlackoutRange(id);
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("blackout_dates").delete().eq("id", id);
  if (error) return { ok: false, error: errorMessage(error, "No se pudo quitar el bloqueo.") };
  emit("ulular-bookings-updated");
  return { ok: true };
}

// ─── Ajustes ────────────────────────────────────────────────────────────────

export async function loadAdminSettings(): Promise<{
  settings: OperationalSettings;
  socialLinks: SocialLinksConfig;
}> {
  if (!isSupabaseConfigured()) {
    return { settings: loadOperationalSettings(), socialLinks: loadStoredSocialLinks() };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.from("settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(error.message);
  const site = settingsRowToSiteSettings(data);
  return { settings: site, socialLinks: site.socialLinks };
}

export async function saveAdminSettings(
  settings: OperationalSettings,
  socialLinks: SocialLinksConfig,
): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    saveOperationalSettings(settings);
    saveStoredSocialLinks(socialLinks);
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("settings")
    .update(operationalToSettingsPatch(settings, socialLinks))
    .eq("id", 1)
    .select("id");
  if (error) return { ok: false, error: errorMessage(error, "No se pudieron guardar los ajustes.") };
  if (!data?.length) {
    return { ok: false, error: "Tu rol no puede editar los ajustes (solo superadmin)." };
  }
  saveStoredSocialLinks(socialLinks);
  emit("ulular-settings-updated");
  return { ok: true };
}

// ─── Staff ──────────────────────────────────────────────────────────────────

export async function listStaff(): Promise<StaffMember[]> {
  if (!isSupabaseConfigured()) return loadStoredStaffList();
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("staff_members")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as StaffMemberRow[]).map((r) => ({
    id: r.email,
    email: r.email,
    name: r.full_name ?? r.email,
    role: r.role,
  }));
}

export async function addStaffMember(member: {
  email: string;
  name: string;
  role: StaffRole;
}): Promise<DataResult<object>> {
  const email = member.email.trim().toLowerCase();
  if (!isSupabaseConfigured()) {
    const list = loadStoredStaffList();
    if (list.some((s) => s.email.toLowerCase() === email)) {
      return { ok: false, error: "Ese correo ya está en el equipo." };
    }
    saveStoredStaffList([
      ...list,
      { id: `staff-${Date.now()}`, email, name: member.name.trim() || email, role: member.role },
    ]);
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("staff_members")
    .insert({ email, full_name: member.name.trim() || null, role: member.role });
  if (error) {
    return {
      ok: false,
      error:
        error.code === "23505"
          ? "Ese correo ya está en el equipo."
          : errorMessage(error, "No se pudo agregar (¿tu rol lo permite?)."),
    };
  }
  emit("ulular-staff-updated");
  return { ok: true };
}

/** Cambia el rol de alguien del equipo (la RLS solo lo permite a superadmin/developer). */
export async function updateStaffRole(email: string, role: StaffRole): Promise<DataResult<object>> {
  const target = email.trim().toLowerCase();
  if (!isSupabaseConfigured()) {
    saveStoredStaffList(
      loadStoredStaffList().map((s) => (s.email.toLowerCase() === target ? { ...s, role } : s)),
    );
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("staff_members")
    .update({ role })
    .eq("email", target)
    .select("email");
  if (error) return { ok: false, error: errorMessage(error, "No se pudo cambiar el rol.") };
  if (!data?.length) return { ok: false, error: "Tu rol no puede cambiar el de esta persona." };
  emit("ulular-staff-updated");
  return { ok: true };
}

export async function removeStaffMember(email: string): Promise<DataResult<object>> {
  const target = email.trim().toLowerCase();
  if (!isSupabaseConfigured()) {
    saveStoredStaffList(loadStoredStaffList().filter((s) => s.email.toLowerCase() !== target));
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("staff_members")
    .delete()
    .eq("email", target)
    .select("email");
  if (error) return { ok: false, error: errorMessage(error, "No se pudo quitar.") };
  if (!data?.length) return { ok: false, error: "Tu rol no puede quitar a esta persona." };
  emit("ulular-staff-updated");
  return { ok: true };
}

// ─── Reseñas (tabla `reviews`, migración 0007) ──────────────────────────────

export async function listAdminReviews(): Promise<GoogleReview[]> {
  if (!isSupabaseConfigured()) return loadStoredGoogleReviews();
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("reviews")
    .select("id,author_name,author_role,rating,body,published_at,relative_time_label,source_url")
    .order("rating", { ascending: false })
    .order("published_at", { ascending: false });
  if (error) {
    throw new Error(
      /reviews/.test(error.message) && /exist|schema cache/.test(error.message)
        ? "Falta aplicar la migración 0007 (tabla de reseñas) en Supabase."
        : error.message,
    );
  }
  return ((data ?? []) as ReviewRow[]).map(reviewRowToGoogleReview);
}

export async function addReview(input: {
  authorName: string;
  rating: GoogleReview["rating"];
  text: string;
  publishedAt: string;
  relativeTimeLabel: string;
  sourceUrl?: string;
}): Promise<DataResult<object>> {
  const authorName = input.authorName.trim().slice(0, REVIEW_AUTHOR_MAX);
  const text = input.text.trim().slice(0, REVIEW_TEXT_MAX);
  if (!authorName || !text) {
    return { ok: false, error: "Escribe el nombre del autor y el texto de la reseña." };
  }
  const sourceUrl = input.sourceUrl?.trim();
  if (sourceUrl && !/^https:\/\//.test(sourceUrl)) {
    return { ok: false, error: "El enlace de la reseña debe empezar con https://" };
  }
  if (!isSupabaseConfigured()) {
    saveStoredGoogleReviews([
      {
        id: `rev-${Date.now()}`,
        authorName,
        authorRole: "Reseña en Google Maps",
        rating: input.rating,
        text,
        publishedAt: input.publishedAt,
        relativeTimeLabel: input.relativeTimeLabel.trim(),
        sourceUrl: sourceUrl || undefined,
        verifiedGoogle: true,
      },
      ...loadStoredGoogleReviews(),
    ]);
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.from("reviews").insert({
    author_name: authorName,
    rating: input.rating,
    body: text,
    published_at: input.publishedAt,
    relative_time_label: input.relativeTimeLabel.trim().slice(0, 40) || null,
    source_url: sourceUrl || null,
  });
  if (error) return { ok: false, error: errorMessage(error, "No se pudo guardar la reseña (¿tu rol lo permite?).") };
  emit("ulular-reviews-updated");
  return { ok: true };
}

export async function deleteReview(id: string): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    saveStoredGoogleReviews(loadStoredGoogleReviews().filter((r) => r.id !== id));
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.from("reviews").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: errorMessage(error, "No se pudo borrar la reseña.") };
  if (!data?.length) return { ok: false, error: "Tu rol no puede borrar reseñas." };
  emit("ulular-reviews-updated");
  return { ok: true };
}

// ─── Eventos ────────────────────────────────────────────────────────────────

export async function listAdminEvents(): Promise<UlularEvent[]> {
  if (!isSupabaseConfigured()) return loadStoredEvents();
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("starts_at", { ascending: false });
  if (error) throw new Error(error.message);
  const events = ((data ?? []) as EventRow[]).map(eventRowToUlularEvent);
  saveStoredEvents(events);
  return events;
}

/** Crea (sin `id`) o actualiza un evento. */
/**
 * Sube un flyer ya comprimido. Supabase: bucket público `flyers` (completo +
 * miniatura) y devuelve la URL pública. Demo: data URL en el navegador.
 */
export async function uploadFlyer(flyer: CompressedFlyer): Promise<DataResult<{ url: string }>> {
  if (!isSupabaseConfigured()) {
    return { ok: true, url: await blobToDataUrl(flyer.full) };
  }
  const supabase = createSupabaseBrowserClient();
  const bucket = supabase.storage.from(FLYERS_BUCKET);
  const path = newFlyerPath(flyer.ext);
  const options = { contentType: flyer.mime, cacheControl: "31536000", upsert: false };
  const full = await bucket.upload(path, flyer.full, options);
  if (full.error) {
    return { ok: false, error: errorMessage(full.error, "No se pudo subir el flyer.") };
  }
  const thumb = await bucket.upload(flyerThumbPath(path), flyer.thumb, options);
  if (thumb.error) {
    await bucket.remove([path]);
    return { ok: false, error: errorMessage(thumb.error, "No se pudo subir el flyer.") };
  }
  return { ok: true, url: bucket.getPublicUrl(path).data.publicUrl };
}

/** Borra del Storage un flyer subido por el panel (y su miniatura). Otras URLs se ignoran. */
export async function removeFlyer(url: string | null | undefined): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const path = flyerStoragePath(url, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (!path) return;
  const supabase = createSupabaseBrowserClient();
  // Si falla solo queda un archivo huérfano; el evento ya se guardó bien.
  await supabase.storage.from(FLYERS_BUCKET).remove([path, flyerThumbPath(path)]);
}

export async function saveEvent(
  event: Omit<UlularEvent, "id">,
  id?: string,
): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    const list = loadStoredEvents();
    saveStoredEvents(
      id
        ? list.map((e) => (e.id === id ? { ...event, id } : e))
        : [{ ...event, id: `evt-${Date.now()}` }, ...list],
    );
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  let previousFlyer: string | null = null;
  if (id) {
    const { data } = await supabase.from("events").select("flyer_url").eq("id", id).maybeSingle();
    previousFlyer = (data as { flyer_url: string | null } | null)?.flyer_url ?? null;
  }
  const row = { ...ulularEventToEventRow(event), updated_at: new Date().toISOString() };
  const { error } = id
    ? await supabase.from("events").update(row).eq("id", id)
    : await supabase.from("events").insert(row);
  if (error) return { ok: false, error: errorMessage(error, "No se pudo guardar el evento.") };
  if (previousFlyer && previousFlyer !== row.flyer_url) {
    await removeFlyer(previousFlyer);
  }
  await listAdminEvents();
  return { ok: true };
}

export async function deleteEvent(id: string): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    saveStoredEvents(loadStoredEvents().filter((e) => e.id !== id));
    return { ok: true };
  }
  const supabase = createSupabaseBrowserClient();
  const { data } = await supabase.from("events").select("flyer_url").eq("id", id).maybeSingle();
  const flyer = (data as { flyer_url: string | null } | null)?.flyer_url ?? null;
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) return { ok: false, error: errorMessage(error, "No se pudo eliminar el evento.") };
  await removeFlyer(flyer);
  await listAdminEvents();
  return { ok: true };
}

/** Demo: restaura la cartelera de ejemplo. Supabase: la agrega si está vacía. */
export async function loadSampleEvents(): Promise<DataResult<object>> {
  if (!isSupabaseConfigured()) {
    saveStoredEvents(DEFAULT_EVENTS);
    return { ok: true };
  }
  const current = await listAdminEvents();
  if (current.length > 0) {
    return { ok: false, error: "La cartelera ya tiene eventos; los de ejemplo solo se cargan si está vacía." };
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase
    .from("events")
    .insert(DEFAULT_EVENTS.map((ev) => ulularEventToEventRow(ev)));
  if (error) return { ok: false, error: errorMessage(error, "No se pudieron cargar.") };
  await listAdminEvents();
  return { ok: true };
}
