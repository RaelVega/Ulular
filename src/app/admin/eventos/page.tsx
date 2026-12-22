"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { EVENT_TAGS, type UlularEvent } from "@/lib/constants";
import {
  deleteEvent,
  listAdminEvents,
  loadSampleEvents,
  removeFlyer,
  saveEvent,
  uploadFlyer,
} from "@/lib/data/admin";
import { compressFlyer, type CompressedFlyer } from "@/lib/flyers";
import {
  formatEventDateLabel,
  isUpcomingEvent,
  splitEventsByDate,
} from "@/lib/events-store";
import {
  AdminButton,
  AdminLinkButton,
  AdminPageHeader,
} from "@/components/admin/ui";
import { StudioIcon } from "@/components/ui/StudioIcon";

/** Fecha de hoy en Querétaro (YYYY-MM-DD), para que el formulario no traiga una fecha pasada. */
function todayInQueretaro(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
}

const EMPTY_FORM: Omit<UlularEvent, "id"> = {
  title: "",
  date: "",
  time: "20:00",
  venue: "Ulular Napule Pizza",
  tag: "Tocada",
  flyerUrl: "",
  description: "",
};

/**
 * Panel de gestión de Eventos (/admin/eventos):
 * Integrado con el menú lateral izquierdo y listado en filas limpias (sin tarjetas).
 */
export default function AdminEventosPage() {
  const [events, setEvents] = useState<UlularEvent[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<UlularEvent, "id">>(() => ({ ...EMPTY_FORM, date: todayInQueretaro() }));
  // ok = mensaje de éxito (lleva ✓); si no, es un aviso de error.
  const [feedback, setFeedbackState] = useState<{ ok: boolean; text: string } | null>(null);
  const setFeedback = (text: string | null, ok = false) =>
    setFeedbackState(text === null ? null : { ok, text });
  // Flyer elegido pero aún sin subir: se sube al guardar el evento.
  const [pendingFlyer, setPendingFlyer] = useState<{ data: CompressedFlyer; preview: string } | null>(null);
  const [isProcessingFlyer, setIsProcessingFlyer] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Libera la vista previa local al cambiarla o al salir.
  useEffect(() => {
    if (!pendingFlyer) return;
    return () => URL.revokeObjectURL(pendingFlyer.preview);
  }, [pendingFlyer]);

  const clearFlyer = () => {
    setPendingFlyer(null);
    setForm((prev) => ({ ...prev, flyerUrl: "" }));
  };

  const reload = () => {
    listAdminEvents()
      .then(setEvents)
      .catch((err: unknown) =>
        setFeedbackState({
          ok: false,
          text: err instanceof Error ? err.message : "No se pudieron cargar los eventos.",
        }),
      );
  };

  useEffect(() => {
    reload();
  }, []);

  const handleFlyerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setFeedback(null);
    setIsProcessingFlyer(true);
    try {
      const data = await compressFlyer(file);
      setPendingFlyer({ data, preview: URL.createObjectURL(data.full) });
      setForm((prev) => ({ ...prev, flyerUrl: "" }));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "No se pudo preparar el flyer.");
    } finally {
      setIsProcessingFlyer(false);
      // Permite volver a elegir el mismo archivo.
      input.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date || !form.time || !form.venue.trim()) {
      setFeedback("Completa título, fecha, hora y lugar.");
      return;
    }

    if (isSaving || isProcessingFlyer) return;
    setIsSaving(true);
    let flyerUrl = form.flyerUrl?.trim() ? form.flyerUrl.trim() : undefined;
    let uploadedUrl: string | null = null;
    if (pendingFlyer) {
      const up = await uploadFlyer(pendingFlyer.data);
      if (!up.ok) {
        setIsSaving(false);
        setFeedback(up.error);
        return;
      }
      flyerUrl = uploadedUrl = up.url;
    }

    const clean: Omit<UlularEvent, "id"> = {
      title: form.title.trim().toLowerCase(),
      date: form.date,
      time: form.time,
      venue: form.venue.trim(),
      tag: form.tag,
      flyerUrl,
      description: form.description?.trim()
        ? form.description.trim()
        : undefined,
    };

    const res = await saveEvent(clean, editingId ?? undefined);
    setIsSaving(false);
    if (!res.ok) {
      // El evento no se guardó: no dejar el flyer recién subido huérfano.
      if (uploadedUrl) await removeFlyer(uploadedUrl);
      setFeedback(res.error);
      return;
    }
    reload();
    setPendingFlyer(null);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, date: todayInQueretaro() });
    setFeedback(
      editingId
        ? "Evento actualizado. Ya se refleja en la página."
        : "Evento agregado. Ya se refleja en la página.",
      true,
    );
  };

  const startEdit = (ev: UlularEvent) => {
    setPendingFlyer(null);
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      date: ev.date,
      time: ev.time,
      venue: ev.venue,
      tag: ev.tag,
      flyerUrl: ev.flyerUrl ?? "",
      description: ev.description ?? "",
    });
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    const target = events.find((e) => e.id === id);
    if (
      !window.confirm(
        `¿Borrar el evento «${target?.title ?? "sin título"}»? Ya no se mostrará en el sitio.`,
      )
    ) {
      return;
    }
    const res = await deleteEvent(id);
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    reload();
    if (editingId === id) {
      setEditingId(null);
      setPendingFlyer(null);
      setForm({ ...EMPTY_FORM, date: todayInQueretaro() });
    }
    setFeedback("Evento eliminado.", true);
  };

  const handleResetDemo = async () => {
    const res = await loadSampleEvents();
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    reload();
    setEditingId(null);
    setPendingFlyer(null);
    setForm({ ...EMPTY_FORM, date: todayInQueretaro() });
    setFeedback("Se cargaron los eventos de ejemplo.", true);
  };

  const { upcoming, past } = splitEventsByDate(events);

  return (
    <div className="max-w-6xl space-y-8">
      <AdminPageHeader
        eyebrow={`Cartelera · ${upcoming.length} próximos`}
        title="eventos."
        actions={
          <AdminLinkButton href="/#eventos" variant="quiet">
            <StudioIcon name="external" className="w-4 h-4" />
            Ver en el sitio
          </AdminLinkButton>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Formulario Crear / Editar (sin caja tarjeta, separado por línea vertical) */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 lg:border-r lg:border-tolex lg:pr-8 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display-title text-2xl">
              {editingId ? "editar evento." : "nuevo evento."}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setPendingFlyer(null);
                  setForm({ ...EMPTY_FORM, date: todayInQueretaro() });
                }}
                className="font-mono-specs text-xs text-ash underline cursor-pointer"
              >
                Cancelar
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="ev-title"
              className="block font-label-caps text-xs text-ash mb-1.5"
            >
              Título del evento *
            </label>
            <input
              id="ev-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ej. noche de open mic & pizza"
              className="w-full min-h-[46px] px-3 bg-ink-2 border border-tolex text-bone text-base focus:border-bone"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ev-date"
                className="block font-label-caps text-xs text-ash mb-1.5"
              >
                Fecha *
              </label>
              <input
                id="ev-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full min-h-[46px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-base"
              />
            </div>
            <div>
              <label
                htmlFor="ev-time"
                className="block font-label-caps text-xs text-ash mb-1.5"
              >
                Hora *
              </label>
              <input
                id="ev-time"
                type="time"
                required
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full min-h-[46px] px-3 bg-ink-2 border border-tolex text-bone font-mono-specs text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ev-venue"
                className="block font-label-caps text-xs text-ash mb-1.5"
              >
                Lugar *
              </label>
              <input
                id="ev-venue"
                type="text"
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Ulular Napule Pizza"
                className="w-full min-h-[46px] px-3 bg-ink-2 border border-tolex text-bone text-base"
              />
            </div>
            <div>
              <label
                htmlFor="ev-tag"
                className="block font-label-caps text-xs text-ash mb-1.5"
              >
                Etiqueta *
              </label>
              <select
                id="ev-tag"
                value={form.tag}
                onChange={(e) => setForm({ ...form, tag: e.target.value })}
                className="w-full min-h-[46px] px-3 bg-ink-2 border border-tolex text-bone text-base"
              >
                {EVENT_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ev-flyer"
              className="block font-label-caps text-xs text-ash mb-1.5"
            >
              Flyer (archivo o URL)
            </label>
            <input
              id="ev-flyer"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFlyerUpload}
              disabled={isProcessingFlyer || isSaving}
              className="w-full text-xs text-ash file:mr-3 file:py-2 file:px-3 file:border file:border-tolex file:bg-ink-2 file:text-bone file:font-mono-specs file:cursor-pointer"
            />
            <input
              type="url"
              value={pendingFlyer ? "" : (form.flyerUrl ?? "")}
              onChange={(e) => {
                setPendingFlyer(null);
                setForm({ ...form, flyerUrl: e.target.value });
              }}
              aria-label="URL del flyer"
              placeholder="...o pega la URL del flyer"
              className="mt-2 w-full min-h-[42px] px-3 bg-ink-2 border border-tolex text-bone text-sm font-mono-specs"
            />
            {isProcessingFlyer && (
              <p className="mt-2 font-mono-specs text-xs text-ash" role="status">
                Preparando el flyer…
              </p>
            )}
            {(pendingFlyer || form.flyerUrl) && (
              <div className="mt-2 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pendingFlyer?.preview ?? form.flyerUrl}
                  alt="Vista previa de flyer"
                  className="w-16 h-20 object-cover border border-bone"
                />
                <button
                  type="button"
                  onClick={clearFlyer}
                  aria-label="Quitar flyer"
                  title="Quitar flyer"
                  className="inline-flex items-center justify-center w-9 h-9 border border-tolex text-ash hover:text-bone cursor-pointer"
                >
                  <StudioIcon name="trash" className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="ev-desc"
              className="block font-label-caps text-xs text-ash mb-1.5"
            >
              Descripción (opcional)
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              value={form.description ?? ""}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Lineup de bandas, cover o entrada libre..."
              className="w-full p-3 bg-ink-2 border border-tolex text-bone text-base"
            />
          </div>

          {feedback && (
            <p
              role={feedback.ok ? "status" : "alert"}
              className={`font-mono-specs text-xs border-l-2 pl-3 py-1 text-bone ${
                feedback.ok ? "border-bone" : "border-danger border-dashed"
              }`}
            >
              {feedback.ok ? "✓" : "▪"} {feedback.text}
            </p>
          )}

          <AdminButton
            type="submit"
            variant="primary"
            className="w-full"
            disabled={isSaving || isProcessingFlyer}
          >
            {isSaving
              ? pendingFlyer
                ? "Subiendo flyer…"
                : "Guardando…"
              : editingId
                ? "Guardar cambios"
                : "Publicar evento"}
          </AdminButton>
        </form>

        {/* Lista de eventos Próximos y Pasados en filas (sin tarjetas) */}
        <div className="lg:col-span-7 space-y-8">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-tolex">
              <h2 className="font-label-caps text-bone">
                Próximos eventos ({upcoming.length})
              </h2>
              <button
                type="button"
                onClick={handleResetDemo}
                className="font-mono-specs text-xs text-ash hover:text-bone underline cursor-pointer"
              >
                Restaurar ejemplos
              </button>
            </div>
            <div className="divide-y divide-tolex border-b border-tolex">
              {upcoming.map((ev) => (
                <EventAdminRow
                  key={ev.id}
                  event={ev}
                  onEdit={() => startEdit(ev)}
                  onDelete={() => handleDelete(ev.id)}
                />
              ))}
              {upcoming.length === 0 && (
                <p className="text-sm text-ash py-6">
                  No hay eventos próximos registrados.
                </p>
              )}
            </div>
          </div>

          <div>
            <h2 className="font-label-caps text-ash pb-3 border-b border-tolex">
              Eventos pasados ({past.length})
            </h2>
            <div className="divide-y divide-tolex border-b border-tolex">
              {past.map((ev) => (
                <EventAdminRow
                  key={ev.id}
                  event={ev}
                  onEdit={() => startEdit(ev)}
                  onDelete={() => handleDelete(ev.id)}
                />
              ))}
              {past.length === 0 && (
                <p className="text-sm text-ash py-6">
                  No hay eventos pasados registrados.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EventAdminRow({
  event,
  onEdit,
  onDelete,
}: {
  event: UlularEvent;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const upcoming = isUpcomingEvent(event);
  return (
    <div className="py-4 flex items-center justify-between gap-4 hover:bg-ink-2/50 px-2 transition-colors">
      <div className="flex items-start gap-3.5 min-w-0">
        {event.flyerUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={event.flyerUrl}
            alt=""
            className="w-12 h-16 object-cover border border-tolex shrink-0"
          />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono-specs text-[0.65rem] px-1.5 py-0.5 border ${
                upcoming
                  ? "border-bone bg-bone text-ink"
                  : "border-dashed border-smoke text-ash"
              }`}
            >
              {upcoming ? "Próximo" : "Pasado"}
            </span>
            <span className="font-label-caps text-[0.65rem] text-ash">
              {event.tag} · {event.venue}
            </span>
          </div>
          <p className="font-display-title text-xl text-bone mt-1 truncate">
            {event.title}
          </p>
          <p className="font-mono-specs text-xs text-ash">
            {formatEventDateLabel(event.date)} · {event.time} h
          </p>
        </div>
      </div>

      {/* Botones de acción solo con iconos */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Editar ${event.title}`}
          title="Editar evento"
          className="inline-flex items-center justify-center w-10 h-10 border border-tolex bg-ink-2 text-bone hover:border-bone hover:text-bone cursor-pointer transition-colors"
        >
          <StudioIcon name="edit" className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Eliminar ${event.title}`}
          title="Eliminar evento"
          className="inline-flex items-center justify-center w-10 h-10 border border-tolex bg-ink-2 text-ash hover:border-bone hover:text-bone cursor-pointer transition-colors"
        >
          <StudioIcon name="trash" className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
