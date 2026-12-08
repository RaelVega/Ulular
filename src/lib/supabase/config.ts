/**
 * ¿Hay proyecto de Supabase configurado?
 *
 * - Sí → las reservas, ajustes, eventos y el acceso al panel viven en Supabase
 *   (una sola agenda para todos los dispositivos).
 * - No → modo demo: todo se guarda en el `localStorage` de cada navegador.
 *
 * Las variables `NEXT_PUBLIC_*` se escriben literales para que Next.js las
 * incruste en el bundle del cliente.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
