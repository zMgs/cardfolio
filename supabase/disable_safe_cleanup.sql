-- OPTIONAL emergency switch, only if cleanup misbehaves. No rows/files deleted.
begin;
revoke execute on function public.cardfolio_safe_storage_retire(bigint,text[]) from public,anon,authenticated;
drop policy if exists cardfolio_images_retired_delete on storage.objects;
create policy cardfolio_images_retired_delete on storage.objects as restrictive for delete to authenticated,anon
using (bucket_id <> 'cardfolio-images');
commit;
