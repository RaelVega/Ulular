import { describe, expect, it } from "vitest";
import { cancelledBookingPush, newBookingPush } from "../push-messages";

// 22 dic 2026, 17:00–19:00 en Querétaro (UTC-6)
const booking = {
  code: "UL-AZB8N7",
  band_name: "Los Zopilotes",
  starts_at: "2026-12-22T23:00:00.000Z",
  ends_at: "2026-12-23T01:00:00.000Z",
  total: 300,
};

describe("mensajes de los avisos push", () => {
  it("reserva nueva: banda, día, horario y total, y abre el panel", () => {
    const p = newBookingPush(booking);
    expect(p.title).toBe("Nueva reserva por confirmar");
    expect(p.body).toContain("Los Zopilotes");
    expect(p.body).toContain("17:00–19:00");
    expect(p.body).toContain("$300 MXN");
    expect(p.url).toBe("/admin");
    expect(p.tag).toBe("reserva-UL-AZB8N7");
  });

  it("cancelación a tiempo y tardía", () => {
    expect(cancelledBookingPush({ ...booking, status: "cancelled" }).title).toBe("Reserva cancelada");
    expect(cancelledBookingPush({ ...booking, status: "late_cancel" }).title).toBe("Cancelación tardía (se cobra)");
  });

  it("no incluye teléfono ni notas", () => {
    const body = JSON.stringify(newBookingPush(booking));
    expect(body).not.toMatch(/\d{10}/);
  });
});
