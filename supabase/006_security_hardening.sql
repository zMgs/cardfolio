-- V9.0.6: execute after 005. No collection or object is deleted or rewritten.
begin;
alter table public.cardfolio_libraries enable row level security;
alter table public.cardfolio_image_gc enable row level security;
revoke all on public.cardfolio_libraries from public,anon;
revoke all on public.cardfolio_image_gc from public,anon,authenticated;
-- Restrictive owner boundaries complement the existing permissive policies.
drop policy if exists cardfolio_library_owner_boundary on public.cardfolio_libraries;
create policy cardfolio_library_owner_boundary on public.cardfolio_libraries as restrictive for all to authenticated
using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists cardfolio_library_anon_block on public.cardfolio_libraries;
create policy cardfolio_library_anon_block on public.cardfolio_libraries as restrictive for all to anon using(false) with check(false);
drop policy if exists cardfolio_storage_owner_boundary on storage.objects;
create policy cardfolio_storage_owner_boundary on storage.objects as restrictive for all to authenticated
using (bucket_id <> 'cardfolio-images' or split_part(name,'/',1)=(select auth.uid())::text)
with check (bucket_id <> 'cardfolio-images' or split_part(name,'/',1)=(select auth.uid())::text);
drop policy if exists cardfolio_storage_anon_block on storage.objects;
create policy cardfolio_storage_anon_block on storage.objects as restrictive for all to anon
using (bucket_id <> 'cardfolio-images') with check (bucket_id <> 'cardfolio-images');
-- Fail closed if the bucket is missing or public. Do not silently modify it.
do $$begin
 if not exists(select 1 from storage.buckets where id='cardfolio-images' and public=false) then raise exception 'Cardfolio bucket must exist and remain private'; end if;
end$$;
-- Bind every RPC write to the account the browser originally loaded, even if its JWT changes.
create or replace function public.cardfolio_secure_commit(p_owner uuid,p_revision bigint,p_library jsonb,p_inline boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid() then raise exception 'Account mismatch' using errcode='42501'; end if;
 return public.cardfolio_safe_commit(p_revision,p_library,p_inline);
end;$$;
revoke all on function public.cardfolio_secure_commit(uuid,bigint,jsonb,boolean),public.cardfolio_safe_commit(bigint,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.cardfolio_secure_commit(uuid,bigint,jsonb,boolean) to authenticated;
-- Keep the original broken cleanup RPC and image guard disabled.
revoke execute on function public.cardfolio_storage_scan(boolean,boolean) from public,anon,authenticated;
drop trigger if exists cardfolio_image_guard on public.cardfolio_libraries;
commit;
