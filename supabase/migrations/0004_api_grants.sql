-- 0004: privilegios explícitos para la Data API (PostgREST).
-- Los proyectos nuevos de Supabase ya no otorgan por defecto SELECT/INSERT/...
-- a anon/authenticated/service_role sobre tablas creadas desde SQL.
-- Los GRANT solo abren la puerta a la tabla; lo que cada rol ve o cambia
-- lo siguen decidiendo las políticas RLS de 0001–0003.

-- Público (visitantes sin sesión): solo lectura de ajustes y eventos.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.settings, public.events to anon;

-- Sesión de Google: RLS limita todo a staff (is_staff / is_superadmin).
grant select, update on public.settings to authenticated;
grant select, insert, update, delete on
  public.events,
  public.bookings,
  public.blackout_dates,
  public.staff_members,
  public.push_subscriptions
to authenticated;

-- Servidor (secret / service_role key): acceso completo; ignora RLS.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Funciones que usan las políticas RLS y el panel.
grant execute on function
  public.is_staff(),
  public.is_superadmin(),
  public.is_developer(),
  public.is_owner(),
  public.current_staff_role(),
  public.current_staff_member()
to anon, authenticated, service_role;
