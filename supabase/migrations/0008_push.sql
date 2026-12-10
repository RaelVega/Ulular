-- 0008: avisos push al panel (Web Push). Aplicar en el SQL Editor. Idempotente.
--
-- 1. push_subscriptions apuntaba a `profiles`, que ya no se usa (el staff se
--    autoriza por correo en staff_members desde 0003). Ahora apunta al usuario
--    de Supabase Auth y toma auth.uid() por defecto.
-- 2. Un dispositivo = una suscripción (único por `endpoint`).
-- 3. staff_push_subscriptions(): solo las suscripciones de personas que
--    SIGUEN en el equipo (si alguien se da de baja, deja de recibir avisos).
--    Solo la usa el servidor (service role).

alter table public.push_subscriptions
  drop constraint if exists push_subscriptions_user_id_fkey;
alter table public.push_subscriptions
  add constraint push_subscriptions_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;
alter table public.push_subscriptions
  alter column user_id set default auth.uid();

alter table public.push_subscriptions
  add column if not exists endpoint text
  generated always as (subscription ->> 'endpoint') stored;
create unique index if not exists push_subscriptions_endpoint_key
  on public.push_subscriptions (endpoint);

create or replace function public.staff_push_subscriptions()
returns table (id int, subscription jsonb)
language sql
security definer
stable
set search_path = public, auth
as $$
  select ps.id, ps.subscription
  from public.push_subscriptions ps
  join auth.users u on u.id = ps.user_id
  join public.staff_members sm on lower(sm.email) = lower(u.email)
  where u.email_confirmed_at is not null;
$$;

revoke all on function public.staff_push_subscriptions() from public, anon, authenticated;
grant execute on function public.staff_push_subscriptions() to service_role;
