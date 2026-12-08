"use client";

import { useEffect } from "react";
import { fetchPublicEvents, fetchSiteSettings } from "@/lib/data/public";
import { saveStoredEvents, saveStoredSocialLinks } from "@/lib/events-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Con Supabase, trae eventos y redes de la BD y los deja en la caché local que
 * ya leen Header, Footer, EventsSection, etc. (emiten `ulular-*-updated`).
 * En modo demo no hace nada: la caché local ES la fuente de datos.
 */
export function SiteContentSync() {
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    void Promise.all([fetchSiteSettings(), fetchPublicEvents()]).then(
      ([settings, events]) => {
        if (!active) return;
        saveStoredSocialLinks(settings.socialLinks);
        saveStoredEvents(events);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  return null;
}
