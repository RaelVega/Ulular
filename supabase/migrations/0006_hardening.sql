-- 0006: endurecimiento tras la auditoría de pre-producción (dic 2026).
-- Aplicar en el SQL Editor de Supabase. Es idempotente.
--
-- 1. Límite de peticiones compartido entre instancias (`hit_rate_limit`).
--    El servidor lo usa si existe; si no, cae a un contador en memoria.
-- 2. `settings`: anon ya no puede leer `google_calendar_id`.
-- 3. `push_subscriptions`: solo staff puede registrar suscripciones.

-- 1. Límite de peticiones -------------------------------------------------
create table if not exists public.rate_limits (
  key text primary key,
  count int not null default 0,
  reset_at timestamptz not null
);

alter table public.rate_limits enable row level security;
-- Sin políticas: solo la service role (que ignora RLS) la toca.
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

create or replace function public.hit_rate_limit(
  p_key text,
  p_limit int,
  p_window_seconds int
)
returns table (allowed boolean, retry_after int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_reset timestamptz;
begin
  insert into public.rate_limits as r (key, count, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update
    set count = case when r.reset_at <= now() then 1 else r.count + 1 end,
        reset_at = case when r.reset_at <= now()
                        then now() + make_interval(secs => p_window_seconds)
                        else r.reset_at end
  returning r.count, r.reset_at into v_count, v_reset;

  -- Limpieza oportunista de ventanas vencidas.
  if random() < 0.02 then
    delete from public.rate_limits where reset_at < now() - interval '1 day';
  end if;

  allowed := v_count <= p_limit;
  retry_after := greatest(1, ceil(extract(epoch from (v_reset - now())))::int);
  return next;
end;
$$;

revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

-- 2. settings: columnas públicas sin google_calendar_id --------------------
revoke select on public.settings from anon;
grant select (
  id, open_hours, price_per_hour, min_hours, max_days_ahead,
  pending_ttl_hours, cancel_notice_hours, whatsapp_number,
  whatsapp_channel_url, social_links, updated_at
) on public.settings to anon;

-- 3. push_subscriptions: solo staff ----------------------------------------
drop policy if exists "Usuario gestiona sus suscripciones push" on public.push_subscriptions;
create policy "Staff gestiona sus suscripciones push"
  on public.push_subscriptions for all
  using (auth.uid() = user_id and public.is_staff())
  with check (auth.uid() = user_id and public.is_staff());
