-- 0005: ocupación en tiempo real.
-- `busy_slots` es un espejo SIN datos personales de los horarios apartados
-- (reservas activas + bloqueos). El sitio público lo lee y se suscribe a sus
-- cambios con Supabase Realtime; la tabla `bookings` sigue cerrada al público.

create table if not exists public.busy_slots (
  -- 'b:<md5 del id de la reserva>' o 'x:<id del bloqueo>'; no expone el uuid real.
  id text primary key,
  kind text not null check (kind in ('booking', 'blackout')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index if not exists busy_slots_range_idx on public.busy_slots (starts_at, ends_at);

alter table public.busy_slots enable row level security;

drop policy if exists "Ocupación visible para lectura pública" on public.busy_slots;
create policy "Ocupación visible para lectura pública"
  on public.busy_slots for select using (true);

grant select on public.busy_slots to anon, authenticated;
grant all on public.busy_slots to service_role;

-- Reservas → espejo
create or replace function public.sync_busy_slot_from_booking()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  slot_id text;
begin
  if tg_op = 'DELETE' then
    delete from public.busy_slots where id = 'b:' || md5(old.id::text);
    return old;
  end if;

  slot_id := 'b:' || md5(new.id::text);
  if new.status in ('pending', 'confirmed') then
    insert into public.busy_slots (id, kind, starts_at, ends_at)
    values (slot_id, 'booking', new.starts_at, new.ends_at)
    on conflict (id) do update
      set starts_at = excluded.starts_at,
          ends_at = excluded.ends_at,
          updated_at = now();
  else
    delete from public.busy_slots where id = slot_id;
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_busy_slots on public.bookings;
create trigger bookings_busy_slots
  after insert or update or delete on public.bookings
  for each row execute function public.sync_busy_slot_from_booking();

-- Bloqueos → espejo
create or replace function public.sync_busy_slot_from_blackout()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.busy_slots where id = 'x:' || old.id;
    return old;
  end if;
  insert into public.busy_slots (id, kind, starts_at, ends_at)
  values ('x:' || new.id, 'blackout', new.starts_at, new.ends_at)
  on conflict (id) do update
    set starts_at = excluded.starts_at,
        ends_at = excluded.ends_at,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists blackout_dates_busy_slots on public.blackout_dates;
create trigger blackout_dates_busy_slots
  after insert or update or delete on public.blackout_dates
  for each row execute function public.sync_busy_slot_from_blackout();

revoke execute on function public.sync_busy_slot_from_booking() from public, anon, authenticated;
revoke execute on function public.sync_busy_slot_from_blackout() from public, anon, authenticated;

-- Llenar el espejo con lo que ya existe.
insert into public.busy_slots (id, kind, starts_at, ends_at)
select 'b:' || md5(id::text), 'booking', starts_at, ends_at
from public.bookings
where status in ('pending', 'confirmed')
on conflict (id) do nothing;

insert into public.busy_slots (id, kind, starts_at, ends_at)
select 'x:' || id, 'blackout', starts_at, ends_at
from public.blackout_dates
on conflict (id) do nothing;

-- Realtime: público (busy_slots) y panel (bookings / blackout_dates, filtrados
-- por RLS: solo staff recibe esos cambios).
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['busy_slots', 'bookings', 'blackout_dates'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
