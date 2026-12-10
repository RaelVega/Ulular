import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRequestStaffRole } from "@/lib/server/api-helpers";
import { isPushConfigured, notifyUser } from "@/lib/server/push";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

/** «Probar aviso» del panel: manda un aviso solo a los dispositivos de quien lo pide. */
export async function POST(request: Request) {
  const rl = await rateLimit(`pushtest:${clientIp(request)}`, 5, 600);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);
  if (!(await getRequestStaffRole())) {
    return NextResponse.json({ ok: false, error: "Necesitas iniciar sesión como staff." }, { status: 401 });
  }
  if (!isPushConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Los avisos push no están configurados en el servidor (faltan las llaves VAPID)." },
      { status: 503 },
    );
  }
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sesión no válida." }, { status: 401 });
  const sent = await notifyUser(user.id, {
    title: "Ulular · aviso de prueba",
    body: "Así te llegarán las reservas nuevas y las cancelaciones.",
    url: "/admin",
    tag: "prueba",
  });
  return NextResponse.json({ ok: sent > 0, sent, error: sent ? undefined : "Este usuario no tiene dispositivos con avisos activos." });
}
