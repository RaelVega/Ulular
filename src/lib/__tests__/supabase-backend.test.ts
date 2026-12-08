import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { createSupabaseBookingsBackend } from "../server/supabase-backend";

/**
 * Verifica las peticiones HTTP que supabase-js manda a PostgREST (sin red):
 * filtros, RPC y traducción de errores de Postgres.
 */
function setup(respond: (url: URL, init: RequestInit) => { status: number; body?: unknown }) {
  const calls: { method: string; url: URL; body?: string }[] = [];
  const fakeFetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    calls.push({ method: init.method ?? "GET", url, body: init.body as string | undefined });
    const r = respond(url, init);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), {
      status: r.status,
      headers: { "Content-Type": "application/json" },
    });
  };
  const client = createClient("https://demo.supabase.co", "service-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fakeFetch as typeof fetch },
  });
  return { backend: createSupabaseBookingsBackend(client), calls };
}

describe("createSupabaseBookingsBackend (PostgREST)", () => {
  it("lista reservas activas que se cruzan con el rango", async () => {
    const { backend, calls } = setup(() => ({ status: 200, body: [] }));
    await backend.listActiveOverlapping("2026-12-09T00:00:00-06:00", "2026-12-10T06:00:00-06:00");
    const { url, method } = calls[0]!;
    expect(method).toBe("GET");
    expect(url.pathname).toBe("/rest/v1/bookings");
    expect(url.searchParams.get("status")).toBe("in.(pending,confirmed)");
    expect(url.searchParams.get("starts_at")).toBe("lt.2026-12-10T06:00:00-06:00");
    expect(url.searchParams.get("ends_at")).toBe("gt.2026-12-09T00:00:00-06:00");
  });

  it("expira con la RPC expire_stale_pending_bookings", async () => {
    const { backend, calls } = setup(() => ({ status: 200, body: [{ code: "UL-AAAAAA" }] }));
    const expired = await backend.expireStalePending();
    expect(calls[0]!.method).toBe("POST");
    expect(calls[0]!.url.pathname).toBe("/rest/v1/rpc/expire_stale_pending_bookings");
    expect(expired).toHaveLength(1);
  });

  it("traduce 23P01 (EXCLUDE) a overlap y 23505 a código duplicado", async () => {
    let code = "23P01";
    const { backend, calls } = setup(() => ({
      status: 409,
      body: { code, message: "conflict", details: null, hint: null },
    }));
    const row = {
      code: "UL-AAAAAA",
      band_name: "X",
      contact_name: null,
      phone: "4421112233",
      starts_at: "2026-12-09T18:00:00-06:00",
      ends_at: "2026-12-09T20:00:00-06:00",
      total: 300,
      paid: false,
      status: "pending" as const,
      notes: null,
      admin_notes: null,
      google_event_id: null,
      source: "web" as const,
    };
    expect(await backend.insertBooking(row)).toMatchObject({ ok: false, reason: "overlap" });
    code = "23505";
    expect(await backend.insertBooking(row)).toMatchObject({ ok: false, reason: "duplicate_code" });
    // No manda `hours` (columna generada) ni `id`.
    const sent = JSON.parse(calls[0]!.body!);
    expect(sent).not.toHaveProperty("hours");
    expect(sent).not.toHaveProperty("id");
  });

  it("actualiza solo si el estado sigue activo (cancelación sin carreras)", async () => {
    const { backend, calls } = setup(() => ({ status: 200, body: null }));
    await backend.updateBooking("abc", { status: "cancelled" }, ["pending", "confirmed"]);
    const { url, method } = calls[0]!;
    expect(method).toBe("PATCH");
    expect(url.searchParams.get("id")).toBe("eq.abc");
    expect(url.searchParams.get("status")).toBe("in.(pending,confirmed)");
  });

  it("cuenta pendientes por teléfono con HEAD + count exacto", async () => {
    const { backend, calls } = setup(() => ({ status: 200 }));
    await backend.countActivePendingForPhone("4421112233");
    const { url, method } = calls[0]!;
    expect(method).toBe("HEAD");
    expect(url.searchParams.get("phone")).toBe("eq.4421112233");
    expect(url.searchParams.get("status")).toBe("eq.pending");
  });
});
