import type { SupabaseClient } from "@supabase/supabase-js";
import {
  queryGoogleCalendarFreeBusy,
  syncBookingToGoogleCalendar,
} from "../google-calendar";
import { createSupabaseAdminClient } from "../supabase/server";
import type { BlackoutDateRow, BookingRow } from "../supabase/types";
import type { BookingsBackend, CalendarPort } from "./booking-service";

/**
 * Implementación de `BookingsBackend` con el cliente service role.
 * SOLO servidor (route handlers): nunca importar desde componentes cliente.
 */
export function createSupabaseBookingsBackend(
  client: SupabaseClient = createSupabaseAdminClient(),
): BookingsBackend {
  return {
    async getSettings() {
      const { data, error } = await client
        .from("settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },

    async expireStalePending() {
      const { data, error } = await client.rpc("expire_stale_pending_bookings");
      if (error) throw new Error(error.message);
      return (data ?? []) as BookingRow[];
    },

    async listActiveOverlapping(fromIso, toIso) {
      const { data, error } = await client
        .from("bookings")
        .select("*")
        .in("status", ["pending", "confirmed"])
        .lt("starts_at", toIso)
        .gt("ends_at", fromIso);
      if (error) throw new Error(error.message);
      return (data ?? []) as BookingRow[];
    },

    async listBlackoutsOverlapping(fromIso, toIso) {
      const { data, error } = await client
        .from("blackout_dates")
        .select("*")
        .lt("starts_at", toIso)
        .gt("ends_at", fromIso);
      if (error) throw new Error(error.message);
      return (data ?? []) as BlackoutDateRow[];
    },

    async countActivePendingForPhone(phoneDigits) {
      const { count, error } = await client
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("phone", phoneDigits)
        .eq("status", "pending")
        .gt("ends_at", new Date().toISOString());
      if (error) throw new Error(error.message);
      return count ?? 0;
    },

    async insertBooking(row) {
      const { data, error } = await client
        .from("bookings")
        .insert(row)
        .select("*")
        .single();
      if (error) {
        if (error.code === "23P01") {
          return { ok: false, reason: "overlap", message: error.message };
        }
        if (error.code === "23505") {
          return { ok: false, reason: "duplicate_code", message: error.message };
        }
        return { ok: false, reason: "error", message: error.message };
      }
      return { ok: true, booking: data as BookingRow };
    },

    async findByCode(code) {
      const { data, error } = await client
        .from("bookings")
        .select("*")
        .eq("code", code)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as BookingRow | null) ?? null;
    },

    async findById(id) {
      const { data, error } = await client
        .from("bookings")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as BookingRow | null) ?? null;
    },

    async updateBooking(id, patch, onlyIfStatusIn) {
      let query = client.from("bookings").update(patch).eq("id", id);
      if (onlyIfStatusIn?.length) query = query.in("status", onlyIfStatusIn);
      const { data, error } = await query.select("*").maybeSingle();
      if (error) throw new Error(error.message);
      return (data as BookingRow | null) ?? null;
    },
  };
}

export const googleCalendarPort: CalendarPort = {
  sync: (booking) => syncBookingToGoogleCalendar(booking),
  async freeBusy(fromIso, toIso) {
    const res = await queryGoogleCalendarFreeBusy({
      timeMinIso: fromIso,
      timeMaxIso: toIso,
    });
    return res.busy;
  },
};
