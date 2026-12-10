-- 0007: reseñas en la base de datos (antes vivían en el navegador del admin).
-- Aplicar en el SQL Editor de Supabase. Es idempotente.
--
-- Las reseñas que el administrador carga a mano (copiadas de Google Maps)
-- las ven todos los visitantes. Si hay GOOGLE_MAPS_API_KEY en el servidor,
-- el sitio además trae en vivo las de Google.
-- El enlace para «Dejar reseña» va en settings.social_links.mapsReview.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(author_name) between 1 and 80),
  author_role text check (author_role is null or char_length(author_role) <= 80),
  rating smallint not null check (rating between 1 and 5),
  body text not null check (char_length(body) between 1 and 1500),
  published_at date not null default current_date,
  relative_time_label text check (relative_time_label is null or char_length(relative_time_label) <= 40),
  source_url text check (source_url is null or source_url ~ '^https://'),
  created_at timestamptz not null default now()
);

create index if not exists reviews_order_idx
  on public.reviews (rating desc, published_at desc);

alter table public.reviews enable row level security;

drop policy if exists "Reseñas visibles para todos" on public.reviews;
create policy "Reseñas visibles para todos"
  on public.reviews for select
  using (true);

drop policy if exists "Superadmin gestiona reseñas" on public.reviews;
create policy "Superadmin gestiona reseñas"
  on public.reviews for all
  using (public.is_superadmin())
  with check (public.is_superadmin());

grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant all on public.reviews to service_role;
