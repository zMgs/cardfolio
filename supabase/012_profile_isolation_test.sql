-- Admin-only, uses two existing accounts and rolls back every temporary profile change.
begin;
do $$
declare a uuid; b uuid; current_id uuid; other_id uuid; n bigint; rejected boolean; i int;
begin
 select user_id into a from public.cardfolio_libraries order by user_id limit 1;
 select user_id into b from public.cardfolio_libraries where user_id<>a order by user_id limit 1;
 if a is null or b is null then raise exception 'Need two existing accounts with saved collections'; end if;
 -- Seed rows if absent, without altering existing profiles; the transaction rolls back.
 insert into public.cardfolio_profiles(user_id,display_name) values(a,'Isolation A'),(b,'Isolation B') on conflict(user_id) do nothing;
 for i in 1..2 loop
  current_id:=case when i=1 then a else b end; other_id:=case when i=1 then b else a end;
  perform set_config('request.jwt.claim.sub',current_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_id,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  select count(*) into n from public.cardfolio_profiles where user_id=current_id;
  if n<>1 then raise exception 'Own profile not visible'; end if;
  select count(*) into n from public.cardfolio_profiles where user_id<>current_id;
  if n<>0 then raise exception 'Cross-account profile read allowed'; end if;
  update public.cardfolio_profiles set display_name='Isolation test' where user_id=current_id;
  get diagnostics n=row_count;
  if n<>1 then raise exception 'Own profile not writable'; end if;
  update public.cardfolio_profiles set display_name='Isolation test' where user_id=other_id;
  get diagnostics n=row_count;
  if n<>0 then raise exception 'Cross-account profile update allowed'; end if;
  rejected:=false;
  begin
   insert into public.cardfolio_profiles(user_id,display_name) values(other_id,'Isolation test') on conflict(user_id) do update set display_name=excluded.display_name;
  exception when insufficient_privilege then rejected:=true;
  end;
  if not rejected then raise exception 'Cross-account profile upsert allowed'; end if;
  execute 'reset role';
 end loop;
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 execute 'set local role anon';
 begin
  select count(*) into n from public.cardfolio_profiles;
  if n<>0 then raise exception 'Anonymous profile read allowed'; end if;
 exception when insufficient_privilege then null; end;
 execute 'reset role';
end$$;
rollback;
select 'PASS: profile owner read/write, cross-account and anonymous access blocked; all test changes rolled back' as result;
