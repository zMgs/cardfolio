-- V9.0.5.1. Execute as project owner in SQL Editor, once, before deployment.
-- Never delete directly from storage.objects: actual removal uses the Storage API.
begin;
create table if not exists public.cardfolio_image_gc (
 user_id uuid not null references auth.users(id) on delete cascade,
 path text not null,
 orphan_since timestamptz not null default now(),
 retired boolean not null default false,
 primary key(user_id,path)
);
alter table public.cardfolio_image_gc enable row level security;
revoke all on public.cardfolio_image_gc from public, anon, authenticated;

create or replace function public.cardfolio_image_refs(doc jsonb) returns text[]
language sql immutable set search_path = '' as $$
 select coalesce(array_agg(distinct substring(v #>> '{}' from 13)),array[]::text[])
 from jsonb_path_query(doc, 'strict $.** ? (@.type() == "string")') as x(v)
 where (v #>> '{}') like 'cf-image:v1:%';
$$;
-- Both publishing references and retiring paths serialize on the same per-account lock.
create or replace function public.cardfolio_image_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare refs text[]; p text;
begin
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'Unsupported isolation'; end if;
 perform pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||new.user_id::text,0));
 refs := public.cardfolio_image_refs(new.library);
 foreach p in array refs loop
   if split_part(p,'/',1) <> new.user_id::text or p !~ '^[0-9a-f-]+/(cards|covers)/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$'
      or exists(select 1 from public.cardfolio_image_gc g where g.user_id=new.user_id and g.path=p and g.retired)
      or not exists(select 1 from storage.objects o where o.bucket_id='cardfolio-images' and o.name=p) then
     raise exception using errcode='CF001', message='Image reference unavailable; retry with a fresh upload';
   end if;
 end loop;
 delete from public.cardfolio_image_gc g where g.user_id=new.user_id and not g.retired and g.path=any(refs);
 return new;
end; $$;
drop trigger if exists cardfolio_image_guard on public.cardfolio_libraries;
create trigger cardfolio_image_guard before insert or update on public.cardfolio_libraries for each row execute function public.cardfolio_image_guard();

create or replace function public.cardfolio_image_retired_paths() returns text[]
language sql stable security definer set search_path = '' as $$
 select coalesce(array_agg(g.path),array[]::text[]) from public.cardfolio_image_gc g where g.user_id=(select auth.uid()) and g.retired;
$$;
create or replace function public.cardfolio_image_is_retired(p text) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.cardfolio_image_gc g where g.user_id=(select auth.uid()) and g.path=p and g.retired);
$$;
-- Inspect current committed library, mark orphans, optionally retire at most 100.
-- Manual action may retire immediately; automatic action waits 24h since first observation.
create or replace function public.cardfolio_storage_scan(p_clean boolean default false, p_immediate boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); doc jsonb; refs text[]; paths text[] := array[]::text[]; result jsonb;
begin
 if u is null then raise exception 'Authentication required'; end if;
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'Unsupported isolation'; end if;
 perform pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||u::text,0));
 select l.library into doc from public.cardfolio_libraries l where l.user_id=u;
 if not found then raise exception 'Library unavailable'; end if;
 refs := public.cardfolio_image_refs(doc);
 delete from public.cardfolio_image_gc g where g.user_id=u and not g.retired and g.path=any(refs);
 insert into public.cardfolio_image_gc(user_id,path)
 select u,o.name from storage.objects o where o.bucket_id='cardfolio-images'
 and split_part(o.name,'/',1)=u::text and o.name ~ '^[0-9a-f-]+/(cards|covers)/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$'
 and not(o.name=any(refs)) on conflict do nothing;
 if p_clean then
  -- Retire paths before API deletion. Never reuse a retired name, even if deletion fails.
  select coalesce(array_agg(s.path),array[]::text[]) into paths from (
   select g.path from public.cardfolio_image_gc g join storage.objects o on o.bucket_id='cardfolio-images' and o.name=g.path
   where g.user_id=u and not(g.path=any(refs)) and (g.retired or p_immediate or g.orphan_since<=now()-interval '24 hours')
   order by g.retired desc,g.orphan_since,g.path limit 100
  ) s;
  update public.cardfolio_image_gc g set retired=true where g.user_id=u and g.path=any(paths);
 end if;
 select jsonb_build_object('files',count(*),'bytes',coalesce(sum(sz),0),
 'cardsBytes',coalesce(sum(sz) filter(where kind='cards' and in_use),0),
 'coversBytes',coalesce(sum(sz) filter(where kind='covers' and in_use),0),
 'unusedBytes',coalesce(sum(sz) filter(where not in_use),0),
 'unusedFiles',count(*) filter(where not in_use),'retiredFiles',count(*) filter(where is_retired),'paths',to_jsonb(paths)) into result
 from (select split_part(o.name,'/',2) kind, o.name=any(refs) in_use,
 exists(select 1 from public.cardfolio_image_gc g where g.user_id=u and g.path=o.name and g.retired) is_retired,
 case when o.metadata->>'size' ~ '^[0-9]{1,15}$' then (o.metadata->>'size')::bigint else 0 end sz
 from storage.objects o where o.bucket_id='cardfolio-images' and split_part(o.name,'/',1)=u::text
 and o.name ~ '^[0-9a-f-]+/(cards|covers)/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$') s;
 return result;
end; $$;
revoke all on function public.cardfolio_image_refs(jsonb),public.cardfolio_image_guard(),public.cardfolio_image_retired_paths(),public.cardfolio_image_is_retired(text),public.cardfolio_storage_scan(boolean,boolean) from public,anon,authenticated;
grant execute on function public.cardfolio_image_retired_paths(),public.cardfolio_image_is_retired(text),public.cardfolio_storage_scan(boolean,boolean) to authenticated;
-- Preserve existing SELECT and INSERT policies. Restrictive policies cannot be bypassed by another permissive policy.
drop policy if exists cardfolio_images_retired_delete on storage.objects;
create policy cardfolio_images_retired_delete on storage.objects as restrictive for delete to authenticated
using (bucket_id <> 'cardfolio-images' or (split_part(name,'/',1)=(select auth.uid())::text and public.cardfolio_image_is_retired(name)));
drop policy if exists cardfolio_images_retired_insert on storage.objects;
create policy cardfolio_images_retired_insert on storage.objects as restrictive for insert to authenticated
with check (bucket_id <> 'cardfolio-images' or (split_part(name,'/',1)=(select auth.uid())::text and not public.cardfolio_image_is_retired(name)));
-- No overwrites or moves of immutable objects.
drop policy if exists cardfolio_images_immutable_update on storage.objects;
create policy cardfolio_images_immutable_update on storage.objects as restrictive for update to authenticated
using (bucket_id <> 'cardfolio-images') with check (bucket_id <> 'cardfolio-images');
commit;
