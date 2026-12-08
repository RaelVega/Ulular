-- Migración 0003: pasar de modo demo (localStorage) a Supabase real.
--
-- 1. El staff se autoriza por CORREO (`staff_members`), no por `profiles`:
--    así se puede dar de alta a alguien antes de que entre por primera vez con
--    Google. Solo cuentan correos verificados (`auth.users.email_confirmed_at`).
-- 2. Cualquier persona puede iniciar sesión con Google en Supabase, así que el
--    rol `authenticated` NO significa staff: todas las políticas usan is_staff().
-- 3. `expire_stale_pending_bookings()` libera reservas `pending` vencidas para
--    que el EXCLUDE de `bookings` no las siga contando.

-- ─── Staff (allowlist por correo) ───────────────────────────────────────────
create table if not exists public.staff_members (
  email text primary key
    check (email = lower(email) and position('@' in email) > 1),
  full_name text,
  role staff_role not null default 'admin',
  created_at timestamptz not null default now()
);

insert into public.staff_members (email, full_name, role) values
  ('raelvega33@gmail.com', 'Rael', 'developer'),
  ('ulularsala@gmail.com', 'Administración Ulular', 'superadmin')
on conflict (email) do nothing;

-- Conservar a quien ya estuviera dado de alta en `profiles`.
insert into public.staff_members (email, full_name, role)
select lower(p.email), p.full_name, p.role
from public.profiles p
on conflict (email) do nothing;

-- push_subscriptions colgaba de profiles; ahora cuelga directo de auth.users.
alter table public.push_subscriptions
  drop constraint if exists push_subscriptions_user_id_fkey;
alter table public.push_subscriptions
  add constraint push_subscriptions_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;

drop table public.profiles cascade;

-- ─── Funciones de rol ───────────────────────────────────────────────────────
create or replace function public.current_staff_member()
returns table (email text, full_name text, role staff_role)
language sql
security definer
stable
set search_path = public, auth
as $$
  select s.email, s.full_name, s.role
  from public.staff_members s
  join auth.users u on lower(u.email) = s.email
  where u.id = auth.uid()
    and u.email_confirmed_at is not null
  limit 1;
$$;

create or replace function public.current_staff_role()
returns staff_role
language sql
security definer
stable
set search_path = public, auth
as $$
  select m.role from public.current_staff_member() m;
$$;

create or replace function public.is_staff()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select public.current_staff_role() is not null;
$$;

create or replace function public.is_superadmin()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select coalesce(public.current_staff_role() in ('developer', 'superadmin'), false);
$$;

create or replace function public.is_developer()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select coalesce(public.current_staff_role() = 'developer', false);
$$;

create or replace function public.is_owner()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select public.is_superadmin();
$$;

-- ─── RLS de staff_members ───────────────────────────────────────────────────
alter table public.staff_members enable row level security;

create policy "Staff ve al equipo"
  on public.staff_members for select
  using (public.is_staff());

-- Superadmin administra al equipo; solo un developer toca filas de developer.
create policy "Superadmin agrega staff"
  on public.staff_members for insert
  with check (public.is_superadmin() and (role <> 'developer' or public.is_developer()));

create policy "Superadmin edita staff"
  on public.staff_members for update
  using (public.is_superadmin() and (role <> 'developer' or public.is_developer()))
  with check (public.is_superadmin() and (role <> 'developer' or public.is_developer()));

create policy "Superadmin quita staff"
  on public.staff_members for delete
  using (public.is_superadmin() and (role <> 'developer' or public.is_developer()));

-- ─── Ajustes: solo superadmin escribe (antes faltaba WITH CHECK explícito) ──
drop policy if exists "Solo owner actualiza settings" on public.settings;
create policy "Solo superadmin actualiza settings"
  on public.settings for update
  using (public.is_superadmin())
  with check (public.is_superadmin());

-- ─── Expiración de reservas pending ─────────────────────────────────────────
create or replace function public.expire_stale_pending_bookings()
returns setof public.bookings
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not (coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_staff()) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  return query
  update public.bookings b
     set status = 'expired'
   where b.status = 'pending'
     and b.created_at < now() - make_interval(
       hours => coalesce((select s.pending_ttl_hours from public.settings s where s.id = 1), 24)
     )
  returning b.*;
end;
$$;

revoke execute on function public.expire_stale_pending_bookings() from public, anon;
grant execute on function public.expire_stale_pending_bookings() to authenticated, service_role;

-- Índice para el límite de reservas pendientes por teléfono.
create index if not exists bookings_phone_status_idx on public.bookings (phone, status);

-- ─── Redes: alinear con los valores vigentes del sitio ──────────────────────
update public.settings
   set social_links = social_links
     || jsonb_build_object('maps', 'https://share.google/cNvsrMu7Aymr1UVTx')
 where social_links ->> 'maps' = 'https://share.google/Xj1vuGksqvnVJeEqL';

update public.settings
   set social_links = social_links
     || jsonb_build_object('tiktok', 'https://www.tiktok.com/@ulularsala')
 where coalesce(social_links ->> 'tiktok', '') = '';
