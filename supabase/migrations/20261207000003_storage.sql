-- Private bucket for donated-item photos (design-specs.md §4.1)
-- Families never read the bucket directly; the server hands out short-lived signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uniform-photos', 'uniform-photos', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "staff upload uniform photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'uniform-photos' and public.is_staff());

create policy "staff read uniform photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'uniform-photos' and public.is_staff());

create policy "staff delete uniform photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'uniform-photos' and public.is_staff());
