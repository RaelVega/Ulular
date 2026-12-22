-- 0009 · Flyers de eventos en Supabase Storage
--
-- Antes el panel guardaba el flyer completo (base64, hasta 1.5 MB) dentro de
-- events.flyer_url. Ahora lo comprime en el navegador y lo sube al bucket
-- público `flyers` (completo + miniatura); la tabla solo guarda la URL.
--
-- - Lectura: pública por URL (bucket público; no hace falta política select
--   para ver las imágenes y así nadie puede listar el bucket).
-- - Subir / borrar: solo staff (is_staff()). El borrado de Storage necesita
--   también select, por eso hay una política select limitada al staff.
-- - Límite de 2 MB por archivo y solo WebP o JPEG (lo que genera el panel).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('flyers', 'flyers', true, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "flyers: staff lee" on storage.objects;
drop policy if exists "flyers: staff sube" on storage.objects;
drop policy if exists "flyers: staff actualiza" on storage.objects;
drop policy if exists "flyers: staff borra" on storage.objects;

create policy "flyers: staff lee" on storage.objects
  for select to authenticated
  using (bucket_id = 'flyers' and public.is_staff());

create policy "flyers: staff sube" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'flyers' and public.is_staff());

create policy "flyers: staff actualiza" on storage.objects
  for update to authenticated
  using (bucket_id = 'flyers' and public.is_staff())
  with check (bucket_id = 'flyers' and public.is_staff());

create policy "flyers: staff borra" on storage.objects
  for delete to authenticated
  using (bucket_id = 'flyers' and public.is_staff());
