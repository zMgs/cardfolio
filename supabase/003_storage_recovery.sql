-- V9.0.5.2: emergency recovery. No DELETE of objects or libraries.
-- Run as project owner in SQL Editor before deploying the hotfix.
begin;
-- Stop old clients from retiring files; retain all existing GC records.
revoke execute on function public.cardfolio_storage_scan(boolean,boolean) from public, anon, authenticated;
-- Stop even previously authorized deletes through authenticated Storage clients.
drop policy if exists cardfolio_images_retired_delete on storage.objects;
create policy cardfolio_images_retired_delete on storage.objects as restrictive for delete to authenticated, anon
using (bucket_id <> 'cardfolio-images');
-- Temporarily remove the cross-service availability check from collection writes.
-- The original revision trigger and library RLS remain enabled.
drop trigger if exists cardfolio_image_guard on public.cardfolio_libraries;
commit;
