/**
 * Columnas de `settings` que el público puede leer (migración 0006): sin
 * `google_calendar_id`. Pedir `*` con la clave anon da «permission denied».
 */
export const PUBLIC_SETTINGS_COLUMNS =
  "id,open_hours,price_per_hour,min_hours,max_days_ahead,pending_ttl_hours,cancel_notice_hours,whatsapp_number,whatsapp_channel_url,social_links,updated_at";
