import { describe, expect, it } from "vitest";
import { bookingFormSchema, bookingRowSchema } from "../bookings-engine";

/**
 * Mensajes exactos que ve la banda. Se escribieron antes de pasar a Zod 4 para
 * comprobar que la migración no cambia ningún texto (ni deja un «Required»).
 */
const valid = {
  bandName: "Los Ensayos",
  phone: "4421234567",
  dateStr: "2026-12-20",
  startHour: 18,
  hours: 2,
  acceptRules: true as const,
};

function firstMessage(input: unknown): string | undefined {
  const r = bookingFormSchema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

describe("mensajes de validación del formulario de reserva", () => {
  it.each([
    ["falta la banda", { ...valid, bandName: undefined }, "Escribe el nombre de tu banda o proyecto."],
    ["banda con otro tipo", { ...valid, bandName: 42 }, "Escribe el nombre de tu banda o proyecto."],
    ["banda muy corta", { ...valid, bandName: "A" }, "Escribe el nombre de tu banda o proyecto."],
    ["contacto con otro tipo", { ...valid, contactName: 7 }, "Revisa el nombre de contacto."],
    ["falta el teléfono", { ...valid, phone: undefined }, "Ingresa un número de WhatsApp válido de 10 dígitos."],
    ["teléfono corto", { ...valid, phone: "12345" }, "Ingresa un número de WhatsApp válido de 10 dígitos."],
    ["falta la fecha", { ...valid, dateStr: undefined }, "Selecciona una fecha válida."],
    ["fecha con formato raro", { ...valid, dateStr: "20/12/2026" }, "Selecciona una fecha válida."],
    ["hora como texto", { ...valid, startHour: "18" }, "Selecciona una hora de entrada."],
    ["falta la hora", { ...valid, startHour: undefined }, "Selecciona una hora de entrada."],
    ["faltan las horas", { ...valid, hours: undefined }, "Selecciona cuántas horas quieres."],
    ["cero horas", { ...valid, hours: 0 }, "Mínimo 1 hora."],
    ["demasiadas horas", { ...valid, hours: 13 }, "Máximo 12 horas por reserva."],
    ["no aceptó los lineamientos", { ...valid, acceptRules: false }, "Debes aceptar los lineamientos de la sala para reservar."],
    ["faltan los lineamientos", { ...valid, acceptRules: undefined }, "Debes aceptar los lineamientos de la sala para reservar."],
  ])("%s", (_name, input, expected) => {
    expect(firstMessage(input)).toBe(expected);
  });

  it("acepta notas y contacto opcionales y recorta espacios", () => {
    const r = bookingFormSchema.safeParse({ ...valid, bandName: "  Los Ensayos  ", notes: "  bajo extra " });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.bandName).toBe("Los Ensayos");
      expect(r.data.notes).toBe("bajo extra");
      expect(r.data.contactName).toBeUndefined();
    }
  });
});

describe("bookingRowSchema", () => {
  const row = {
    id: "b1",
    code: "UL-7K2Q",
    band_name: "Banda",
    contact_name: null,
    phone: "4421234567",
    starts_at: "2027-01-07T18:00:00-06:00",
    ends_at: "2027-01-07T20:00:00-06:00",
    hours: 2,
    total: 300,
    paid: false,
    status: "pending",
    notes: null,
    admin_notes: null,
    google_event_id: null,
    source: "web",
    created_at: "2027-01-06T12:00:00.000Z",
  };

  it("acepta fechas con zona horaria y en UTC", () => {
    expect(bookingRowSchema.safeParse(row).success).toBe(true);
    expect(
      bookingRowSchema.safeParse({ ...row, starts_at: "2027-01-08T00:00:00Z", ends_at: "2027-01-08T02:00:00.000Z" }).success,
    ).toBe(true);
  });

  it("rechaza fin antes del inicio, con el mensaje en ends_at", () => {
    const r = bookingRowSchema.safeParse({ ...row, ends_at: "2027-01-07T17:00:00-06:00" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["ends_at"]);
    expect(r.error?.issues[0]?.message).toBe("La hora de fin debe ser posterior al inicio.");
  });

  it("rechaza estados y orígenes desconocidos", () => {
    expect(bookingRowSchema.safeParse({ ...row, status: "borrado" }).success).toBe(false);
    expect(bookingRowSchema.safeParse({ ...row, source: "api" }).success).toBe(false);
  });
});
