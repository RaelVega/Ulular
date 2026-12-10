import { cache } from "react";
import type { SettingsRow } from "../supabase/types";
import { DEFAULT_SITE_SETTINGS, settingsRowToSiteSettings, type SiteSettings } from "./mappers";
import { PUBLIC_SETTINGS_COLUMNS } from "./public-columns";

/**
 * Ajustes públicos leídos en el servidor (precio, horario, días de
 * anticipación…). Así la portada, la ficha para Google y los textos para
 * compartir usan lo que la sala guardó en el panel. Revalida cada 5 min.
 */
export const fetchPublicSettingsServer = cache(async (): Promise<SiteSettings> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return DEFAULT_SITE_SETTINGS;
  try {
    const res = await fetch(`${url}/rest/v1/settings?select=${PUBLIC_SETTINGS_COLUMNS}&id=eq.1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return DEFAULT_SITE_SETTINGS;
    const rows = (await res.json()) as Partial<SettingsRow>[];
    return Array.isArray(rows) && rows[0] ? settingsRowToSiteSettings(rows[0]) : DEFAULT_SITE_SETTINGS;
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
});
