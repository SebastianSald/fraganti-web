-- ============================================================================
-- Fotos de perfumes en Supabase Storage (bucket "perfumes").
--
-- Córrelo UNA vez en Supabase → SQL Editor → New query → Run.
-- Requisito: haber corrido antes supabase/seguridad.sql, que crea la función
-- public.es_admin() (solo los usuarios de la tabla public.admins son admin).
--
-- Resultado: cualquiera puede VER las fotos (las muestra la tienda), pero solo
-- un admin puede subir, cambiar o borrar fotos.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('perfumes', 'perfumes', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "perfumes: lectura publica" on storage.objects;
drop policy if exists "perfumes: admin sube" on storage.objects;
drop policy if exists "perfumes: admin cambia" on storage.objects;
drop policy if exists "perfumes: admin borra" on storage.objects;

create policy "perfumes: lectura publica" on storage.objects
  for select to public
  using (bucket_id = 'perfumes');

create policy "perfumes: admin sube" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'perfumes' and public.es_admin());

create policy "perfumes: admin cambia" on storage.objects
  for update to authenticated
  using (bucket_id = 'perfumes' and public.es_admin())
  with check (bucket_id = 'perfumes' and public.es_admin());

create policy "perfumes: admin borra" on storage.objects
  for delete to authenticated
  using (bucket_id = 'perfumes' and public.es_admin());
