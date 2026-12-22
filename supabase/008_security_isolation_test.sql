-- Run only as project administrator. Simulates authenticated roles with two existing accounts.
-- Read-only database queries; rejected cross-account commit uses NULL library and cannot write.
-- No real JWT, passwords, object paths or account identifiers are printed.
begin;
do $$
declare a uuid; b uuid; current_id uuid; other_id uuid; n bigint; own_n bigint; rejected boolean; total_other_files bigint; i int;
begin
 select user_id into a from public.cardfolio_libraries order by user_id limit 1;
 select user_id into b from public.cardfolio_libraries where user_id<>a order by user_id limit 1;
 if a is null or b is null then raise exception 'Need two test accounts with saved collections'; end if;
 for i in 1..2 loop
  current_id:=case when i=1 then a else b end; other_id:=case when i=1 then b else a end;
  select count(*) into total_other_files from storage.objects where bucket_id='cardfolio-images' and split_part(name,'/',1)=other_id::text;
  if total_other_files=0 then raise exception 'Both test accounts need at least one stored image to test isolation'; end if;
  perform set_config('request.jwt.claim.sub',current_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_id,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  select count(*) into own_n from public.cardfolio_libraries where user_id=current_id;
  select count(*) into n from public.cardfolio_libraries where user_id<>current_id;
  if own_n<>1 or n<>0 then raise exception 'Library isolation failed'; end if;
  select count(*) into own_n from storage.objects where bucket_id='cardfolio-images' and split_part(name,'/',1)=current_id::text;
  select count(*) into n from storage.objects where bucket_id='cardfolio-images' and split_part(name,'/',1)<>current_id::text;
  if own_n=0 or n<>0 then raise exception 'Storage isolation failed'; end if;
  rejected:=false;
  begin
   perform public.cardfolio_secure_commit(other_id,null,null,false);
  exception when insufficient_privilege then rejected:=true;
  end;
  if not rejected then raise exception 'Cross-account RPC not rejected'; end if;
  execute 'reset role';
 end loop;
 -- Anonymous API role: no authenticated subject; any read must return zero or be denied.
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 execute 'set local role anon';
 begin
  select count(*) into n from public.cardfolio_libraries;
  if n<>0 then raise exception 'Anonymous library read allowed'; end if;
 exception when insufficient_privilege then null; end;
 begin
  select count(*) into n from storage.objects where bucket_id='cardfolio-images';
  if n<>0 then raise exception 'Anonymous Storage read allowed'; end if;
 exception when insufficient_privilege then null; end;
 execute 'reset role';
end$$;
rollback;
select 'PASS: both account roles and anon isolated; cross-account commit rejected' as result;
