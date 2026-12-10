import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Regreso de Google OAuth (Supabase PKCE): canjea `code` por la sesión y la
 * guarda en cookies. Solo redirige a rutas internas.
 */
/** Origen público real (detrás de Vercel o con `next dev -H 0.0.0.0`). */
function publicOrigin(request: Request, url: URL): string {
  // En producción, el origen es fijo: no se confía en cabeceras de host.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl && process.env.NODE_ENV === "production") {
    return new URL(siteUrl).origin;
  }
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return url.origin;
  const proto =
    request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = publicOrigin(request, url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/admin";
  // Solo rutas internas: empieza con «/», sin «//» ni «/\\» (que el navegador
  // trata como otro dominio) y con caracteres de ruta normales.
  const next = /^\/(?![\/\\])[\w\-\/?=&.%]*$/.test(nextParam) ? nextParam : "/admin";

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(next, origin));
      }
    } catch {
      // cae al redirect con error
    }
  }

  const errorUrl = new URL("/admin", origin);
  errorUrl.searchParams.set("auth_error", "1");
  return NextResponse.redirect(errorUrl);
}
