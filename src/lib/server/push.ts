import webpush from "web-push";
import { createSupabaseAdminClient } from "../supabase/server";
import type { PushPayload } from "../push-messages";
import { isSupabaseServerConfigured } from "./api-helpers";

/**
 * Envío de avisos Web Push al panel. SOLO servidor.
 * Requiere NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (secreta) y
 * VAPID_SUBJECT. Sin ellas no hace nada (el sitio funciona igual).
 */
export function isPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && isSupabaseServerConfigured(),
  );
}

let vapidReady = false;
function ensureVapid() {
  if (vapidReady) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:avisos@ulular.mx",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  vapidReady = true;
}

interface StoredSubscription {
  id: number;
  subscription: webpush.PushSubscription;
}

/** Envía a una lista de suscripciones y borra las que ya no existen (410/404). */
async function sendTo(subs: StoredSubscription[], payload: PushPayload): Promise<number> {
  ensureVapid();
  const body = JSON.stringify(payload);
  const gone: number[] = [];
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(s.subscription, body, { TTL: 60 * 60 * 24, urgency: "high" });
        sent += 1;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
        else console.error("[push] no se pudo enviar", status ?? err);
      }
    }),
  );
  if (gone.length) {
    await createSupabaseAdminClient().from("push_subscriptions").delete().in("id", gone);
  }
  return sent;
}

/** Avisa a todos los dispositivos del staff vigente. Nunca lanza error. */
export async function notifyStaff(payload: PushPayload): Promise<number> {
  if (!isPushConfigured()) return 0;
  try {
    const { data, error } = await createSupabaseAdminClient().rpc("staff_push_subscriptions");
    if (error || !Array.isArray(data)) return 0;
    return await sendTo(data as StoredSubscription[], payload);
  } catch (err) {
    console.error("[push] error al avisar al staff", err);
    return 0;
  }
}

/** Avisa solo a los dispositivos de un usuario (botón «Probar aviso»). */
export async function notifyUser(userId: string, payload: PushPayload): Promise<number> {
  if (!isPushConfigured()) return 0;
  const { data, error } = await createSupabaseAdminClient()
    .from("push_subscriptions")
    .select("id, subscription")
    .eq("user_id", userId);
  if (error || !data) return 0;
  return sendTo(data as StoredSubscription[], payload);
}
