-- V9.0.5.4: read-only preview extension. Requires 004. No deletion, no changes to write or delete authorization.
begin;
create or replace function public.cardfolio_safe_storage_preview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); doc jsonb; r bigint; result jsonb;
begin
 if u is null then raise exception 'Authentication required'; end if;
 select l.library,l.revision into doc,r from public.cardfolio_libraries l where l.user_id=u;
 if not found then raise exception 'Library unavailable'; end if;
 with files as materialized (
  select o.name,split_part(o.name,'/',2) kind,public.cardfolio_safe_has_ref(doc,o.name) used,
   o.created_at <= now()-interval '10 minutes' eligible, o.created_at,
   case when o.metadata->>'size' ~ '^[0-9]{1,15}$' then (o.metadata->>'size')::bigint else 0 end sz
  from storage.objects o where o.bucket_id='cardfolio-images' and public.cardfolio_safe_path(o.name,u)
 )
 select jsonb_build_object('revision',r,'files',count(*),'bytes',coalesce(sum(sz),0),
  'cardsBytes',coalesce(sum(sz) filter(where used and kind='cards'),0),
  'coversBytes',coalesce(sum(sz) filter(where used and kind='covers'),0),
  'unusedFiles',count(*) filter(where not used),'unusedBytes',coalesce(sum(sz) filter(where not used),0),
  'eligibleFiles',count(*) filter(where not used and eligible),
  'nextEligibleInSeconds',ceil(extract(epoch from (min(created_at) filter(where not used and not eligible) + interval '10 minutes' - now()))),
  'paths',coalesce((select jsonb_agg(s.name order by s.name) from (select name from files where not used and eligible order by name limit 25) s),'[]'::jsonb))
 into result from files;
 return result;
end; $$;


revoke all on function public.cardfolio_safe_storage_preview() from public,anon,authenticated;
grant execute on function public.cardfolio_safe_storage_preview() to authenticated;
commit;
