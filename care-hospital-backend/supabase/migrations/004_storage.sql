-- File storage. Run in the Supabase SQL editor AFTER 002. Not run in the local tests
-- (the local test database has no storage schema), so check it once on the real project.
--
-- public-media : doctor photos and hospital pictures. Anyone can view; admin / marketing upload.
-- patient-docs : private. Files live under "<patient id>/<file name>". The patient, the front desk,
--                an admin, and a doctor who has seen that patient can read. Open a file with a
--                short-lived signed link (60 seconds), never a public link.
-- Size and file-type limits are enforced by the bucket. The type check uses the type the browser
-- declares; a deeper check of the file's real contents would need an upload function (not built).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('public-media', 'public-media', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('patient-docs', 'patient-docs', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "media public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'public-media');
create policy "media staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (select public.my_role()) in ('admin','marketing'));
create policy "media staff update" on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and (select public.my_role()) in ('admin','marketing'))
  with check (bucket_id = 'public-media' and (select public.my_role()) in ('admin','marketing'));
create policy "media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (select public.my_role()) = 'admin');

create policy "docs read" on storage.objects for select to authenticated
  using (bucket_id = 'patient-docs' and (
       (storage.foldername(name))[1] = (select public.my_patient_id())::text
    or (select public.my_role()) in ('reception','admin')
    or ((select public.my_role()) = 'doctor' and exists (
          select 1 from public.appointments a
           where a.patient_id::text = (storage.foldername(name))[1] and a.doctor_id = (select public.my_doctor_id())))));
create policy "docs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'patient-docs' and (
       (storage.foldername(name))[1] = (select public.my_patient_id())::text
    or (select public.my_role()) in ('reception','admin')));
create policy "docs admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'patient-docs' and (select public.my_role()) = 'admin');
