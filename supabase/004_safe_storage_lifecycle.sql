-- V9.0.5.3: run AFTER 003_storage_recovery.sql. No files are deleted by this migration.
-- Only manual deletion via Storage API. Never DELETE directly from storage.objects.
begin;
-- Keep emergency write recovery and old destructive RPC disabled.
drop trigger if exists cardfolio_image_guard on public.cardfolio_libraries;
revoke execute on function public.cardfolio_storage_scan(boolean,boolean) from public,anon,authenticated;

-- The only managed paths are immutable JPEGs owned by this account.
create or replace function public.cardfolio_safe_path(p text, u uuid) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(split_part(p,'/',1)=u::text and p ~ '^[0-9a-f-]+/(cards|covers)/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$',false);
$$;

-- Conservative reference check: valid paths contain only ASCII safe characters.
-- A substring false positive merely keeps an extra file. Includes originals, backs, covers,
-- shared images and unexpected future fields; does not rely on active binder or UI state.
create or replace function public.cardfolio_safe_has_ref(doc jsonb,p text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(strpos(doc::text,'cf-image:v1:'||p)>0,false);
$$;

-- Serialize publication and retirement for this user only. No Storage reads or checks in a save.
-- No trigger: unavailable images are allowed, and the original revision trigger remains intact.
create or replace function public.cardfolio_safe_commit(p_revision bigint,p_library jsonb,p_inline boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r bigint;
begin
 if u is null then raise exception 'Authentication required'; end if;
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'Unsupported isolation'; end if;
 perform pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||u::text,0));
 if not p_inline and exists(select 1 from public.cardfolio_image_gc g where g.user_id=u and g.retired and public.cardfolio_safe_has_ref(p_library,g.path)) then
  return jsonb_build_object('needs_inline',true);
 end if;
 if p_revision is null then
  insert into public.cardfolio_libraries(user_id,library) values(u,p_library)
  on conflict(user_id) do nothing returning revision into r;
 else
  update public.cardfolio_libraries set library=p_library where user_id=u and revision=p_revision returning revision into r;
 end if;
 if r is null then return null; end if;
 return jsonb_build_object('revision',r);
end; $$;

-- Preview is read-only; count only managed files. A newly uploaded file gets 10 minutes
-- before it is eligible, so an in-flight upload is not immediately treated as an orphan.
create or replace function public.cardfolio_safe_storage_preview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); doc jsonb; r bigint; result jsonb;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select l.library,l.revision into doc,r from public.cardfolio_libraries l where l.user_id=u;
 if not found then raise exception 'Library unavailable'; end if;
 with files as materialized (
  select o.name,split_part(o.name,'/',2) kind,public.cardfolio_safe_has_ref(doc,o.name) used,
   o.created_at <= now()-interval '10 minutes' eligible,
   case when o.metadata->>'size' ~ '^[0-9]{1,15}$' then (o.metadata->>'size')::bigint else 0 end sz
  from storage.objects o where o.bucket_id='cardfolio-images' and public.cardfolio_safe_path(o.name,u)
 )
 select jsonb_build_object('revision',r,'files',count(*),'bytes',coalesce(sum(sz),0),
  'cardsBytes',coalesce(sum(sz) filter(where used and kind='cards'),0),
  'coversBytes',coalesce(sum(sz) filter(where used and kind='covers'),0),
  'unusedFiles',count(*) filter(where not used),'unusedBytes',coalesce(sum(sz) filter(where not used),0),
  'eligibleFiles',count(*) filter(where not used and eligible),
  'paths',coalesce((select jsonb_agg(s.name order by s.name) from (select name from files where not used and eligible order by name limit 25) s),'[]'::jsonb))
 into result from files;
 return result;
end; $$;

-- Only retire the exact previewed paths, against the same committed revision.
-- Re-check under a short per-account transaction; do not touch file bytes here.
create or replace function public.cardfolio_safe_storage_retire(p_revision bigint,p_paths text[]) returns text[]
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); doc jsonb; r bigint; paths text[];
begin
 if u is null then raise exception 'Authentication required'; end if;
 if current_setting('transaction_isolation') <> 'read committed' then raise exception 'Unsupported isolation'; end if;
 if p_revision is null or p_paths is null or cardinality(p_paths)>25 or exists(select 1 from unnest(p_paths) as x(p) where not public.cardfolio_safe_path(p,u)) then raise exception 'Invalid cleanup request'; end if;
 if not pg_try_advisory_xact_lock(hashtextextended('cardfolio-image:'||u::text,0)) then raise exception 'Save in progress; retry cleanup'; end if;
 select l.library,l.revision into doc,r from public.cardfolio_libraries l where l.user_id=u for update nowait;
 if not found or r is distinct from p_revision then raise exception 'Collection changed; refresh preview'; end if;
 select coalesce(array_agg(o.name order by o.name),array[]::text[]) into paths from storage.objects o
 where o.bucket_id='cardfolio-images' and o.name=any(p_paths) and public.cardfolio_safe_path(o.name,u)
 and o.created_at<=now()-interval '10 minutes' and not public.cardfolio_safe_has_ref(doc,o.name);
 insert into public.cardfolio_image_gc(user_id,path,retired) select u,p,true from unnest(paths) as x(p)
 on conflict(user_id,path) do update set retired=true;
 return paths;
end; $$;

-- Final authorization checks current committed references again. No Storage lookup, no locks
-- or cross-service checks in normal collection writes. An already retired name is never reused.
create or replace function public.cardfolio_safe_delete_allowed(p text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.cardfolio_safe_path(p,auth.uid())
 and exists(select 1 from public.cardfolio_image_gc g where g.user_id=auth.uid() and g.path=p and g.retired)
 and exists(select 1 from public.cardfolio_libraries l where l.user_id=auth.uid() and not public.cardfolio_safe_has_ref(l.library,p));
$$;
revoke all on function public.cardfolio_safe_path(text,uuid),public.cardfolio_safe_has_ref(jsonb,text),public.cardfolio_safe_commit(bigint,jsonb,boolean),public.cardfolio_safe_storage_preview(),public.cardfolio_safe_storage_retire(bigint,text[]),public.cardfolio_safe_delete_allowed(text) from public,anon,authenticated;
grant execute on function public.cardfolio_safe_commit(bigint,jsonb,boolean),public.cardfolio_safe_storage_preview(),public.cardfolio_safe_storage_retire(bigint,text[]),public.cardfolio_safe_delete_allowed(text) to authenticated;
-- Original owner-only SELECT/INSERT/DELETE, immutable UPDATE and retired INSERT restrictions remain.
-- Separate anonymous restriction avoids invoking an authenticated-only helper as anon.
drop policy if exists cardfolio_images_retired_delete on storage.objects;
drop policy if exists cardfolio_images_anon_delete_block on storage.objects;
create policy cardfolio_images_retired_delete on storage.objects as restrictive for delete to authenticated
using (bucket_id <> 'cardfolio-images' or public.cardfolio_safe_delete_allowed(name));
create policy cardfolio_images_anon_delete_block on storage.objects as restrictive for delete to anon
using (bucket_id <> 'cardfolio-images');
commit;
