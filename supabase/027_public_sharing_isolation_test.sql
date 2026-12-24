-- Admin-only; run as a single batch while sharing is disabled. Uses two existing verified accounts.
-- Every change is rolled back; no Storage/Auth user operations are performed.
BEGIN;
DO $$
DECLARE a uuid; b uuid; r jsonb; f jsonb; rev bigint; t uuid; t2 uuid; pt uuid; rejected boolean; bid text:='v10-isolation-a'; otherbid text:='v10-isolation-b'; fixture jsonb; hidden_token uuid;
BEGIN
 IF public.cardfolio_share_enabled_v10() OR NOT EXISTS(SELECT 1 FROM public.cardfolio_sharing_control WHERE singleton) THEN RAISE EXCEPTION 'Run with sharing disabled'; END IF;
 IF EXISTS(SELECT 1 FROM public.cardfolio_binder_shares) OR EXISTS(SELECT 1 FROM public.cardfolio_public_profiles) THEN RAISE EXCEPTION 'Run before first publication'; END IF;
 SELECT l.user_id INTO a FROM public.cardfolio_libraries l JOIN auth.users u ON u.id=l.user_id WHERE u.email_confirmed_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.cardfolio_account_deletions d WHERE d.user_id=u.id) ORDER BY l.user_id LIMIT 1;
 SELECT l.user_id INTO b FROM public.cardfolio_libraries l JOIN auth.users u ON u.id=l.user_id WHERE u.email_confirmed_at IS NOT NULL AND l.user_id<>a AND NOT EXISTS(SELECT 1 FROM public.cardfolio_account_deletions d WHERE d.user_id=u.id) ORDER BY l.user_id LIMIT 1;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'Need two verified accounts with collections and no pending deletion'; END IF;
 fixture:=jsonb_build_object('version',2,'activeBinderId',bid,'binders',jsonb_build_array(jsonb_build_object('id',bid,'name','Public test','gridSize',1,'color','violet','coverImage','cf-image:v1:private-cover','slots',jsonb_build_array(jsonb_build_object('id','secret-card-id','name','Test <script>','game','Magic','setName','Test set','imageLarge','cf-image:v1:private-card','imageSmall','https://cards.scryfall.io/normal/front/a/b/test.jpg','acquisitionBrl',999.99,'priceBrl',12.50,'priceUsd',3,'recordedAt','secret-date','myp',jsonb_build_object('min',10,'private','secret'),'scryfallUrl','https://example.invalid/private'))),jsonb_build_object('id','hidden-binder','name','hidden name','gridSize',1,'slots',jsonb_build_array(NULL::jsonb))));
 UPDATE public.cardfolio_libraries SET library=fixture WHERE user_id=a RETURNING revision INTO rev;
 UPDATE public.cardfolio_libraries SET library=jsonb_build_object('version',2,'activeBinderId',otherbid,'binders',jsonb_build_array(jsonb_build_object('id',otherbid,'name','Other private','gridSize',1,'slots',jsonb_build_array(NULL::jsonb)))) WHERE user_id=b;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);EXECUTE 'set local role authenticated';
 rejected:=false;BEGIN PERFORM public.cardfolio_sharing_owner_v10('publish',bid,'link',false,NULL,rev);EXCEPTION WHEN insufficient_privilege THEN rejected:=true;END;
 IF NOT rejected THEN RAISE EXCEPTION 'Disabled switch bypassed';END IF;
 EXECUTE 'reset role';UPDATE public.cardfolio_sharing_control SET enabled=true WHERE singleton;
 EXECUTE 'set local role authenticated';
 r:=public.cardfolio_sharing_owner_v10('publish',bid,'link',false,NULL,rev);t:=(r#>>'{shares,0,token}')::uuid;
 IF t IS NULL THEN RAISE EXCEPTION 'No token'; END IF;
 r:=public.cardfolio_sharing_owner_v10('export');IF r::text LIKE '%"token"%' THEN RAISE EXCEPTION 'Export leaked token';END IF;
 rejected:=false;BEGIN PERFORM public.cardfolio_sharing_owner_v10('publish',bid,'link',false,NULL,rev-1);EXCEPTION WHEN raise_exception THEN rejected:=true;END;
 IF NOT rejected THEN RAISE EXCEPTION 'Stale revision accepted';END IF;
 EXECUTE 'reset role';PERFORM set_config('request.jwt.claim.sub','',true);PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);EXECUTE 'set local role anon';
 f:=public.cardfolio_sharing_read_v10('binder',t);
 IF f->>'name' IS DISTINCT FROM 'Public test' OR f#>>'{slots,0,name}' IS DISTINCT FROM 'Test <script>' OR f#>>'{slots,0,image}' IS DISTINCT FROM 'https://cards.scryfall.io/normal/front/a/b/test.jpg' OR f::text ~ '(secret-card-id|private-card|private-cover|acquisitionBrl|recordedAt|secret-date|priceSource|"price"|"currency"|hidden name|"binderId"|"user_id"|"myp")' OR position(a::text in f::text)>0 THEN RAISE EXCEPTION 'Projection invalid or leaked private data: %',f;END IF;
 IF public.cardfolio_sharing_read_v10('binder',gen_random_uuid()) IS NOT NULL OR public.cardfolio_sharing_read_v10('profile',t) IS NOT NULL THEN RAISE EXCEPTION 'Invalid link returned data';END IF;
 rejected:=false;BEGIN PERFORM public.cardfolio_sharing_owner_v10('status');EXCEPTION WHEN insufficient_privilege THEN rejected:=true;END;IF NOT rejected THEN RAISE EXCEPTION 'Anon owner access';END IF;
 EXECUTE 'reset role';PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);EXECUTE 'set local role authenticated';
 r:=public.cardfolio_sharing_owner_v10('status');IF jsonb_array_length(r->'shares')<>0 THEN RAISE EXCEPTION 'Cross account status';END IF;
 PERFORM public.cardfolio_sharing_owner_v10('revoke',bid);IF public.cardfolio_sharing_read_v10('binder',t) IS NULL THEN RAISE EXCEPTION 'Cross account revoke';END IF;
 rejected:=false;BEGIN PERFORM public.cardfolio_sharing_owner_v10('publish',bid,'link',true,NULL,rev);EXCEPTION WHEN raise_exception THEN rejected:=true;END;IF NOT rejected THEN RAISE EXCEPTION 'Cross account publish';END IF;
 EXECUTE 'reset role';PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);EXECUTE 'set local role authenticated';
 r:=public.cardfolio_sharing_owner_v10('profile_on',NULL,NULL,false,'Public alias');pt:=(r#>>'{profile,token}')::uuid;
 IF jsonb_array_length(public.cardfolio_sharing_read_v10('profile',pt)->'binders')<>0 THEN RAISE EXCEPTION 'Unlisted binder on public profile';END IF;
 r:=public.cardfolio_sharing_owner_v10('publish',bid,'public',true,NULL,rev);t2:=(r#>>'{shares,0,token}')::uuid;
 IF t2=t OR public.cardfolio_sharing_read_v10('binder',t) IS NOT NULL OR jsonb_array_length(public.cardfolio_sharing_read_v10('profile',pt)->'binders')<>1 THEN RAISE EXCEPTION 'Public mode / rotation failed';END IF;
 f:=public.cardfolio_sharing_read_v10('binder',t2);IF (f#>>'{slots,0,price}')::numeric IS DISTINCT FROM 12.50 OR f#>>'{slots,0,currency}' IS DISTINCT FROM 'BRL' OR f::text LIKE '%acquisitionBrl%' THEN RAISE EXCEPTION 'Price projection failed';END IF;
 r:=public.cardfolio_sharing_owner_v10('publish',bid,'public',false,NULL,rev);IF (public.cardfolio_sharing_read_v10('binder',t2)#>'{slots,0}')?'price' THEN RAISE EXCEPTION 'Hidden price leaked';END IF;
 r:=public.cardfolio_sharing_owner_v10('rotate',bid,NULL,false,NULL,rev);t:=(r#>>'{shares,0,token}')::uuid;IF t=t2 OR public.cardfolio_sharing_read_v10('binder',t2) IS NOT NULL THEN RAISE EXCEPTION 'Explicit rotation failed';END IF;
 PERFORM public.cardfolio_sharing_owner_v10('profile_off');IF public.cardfolio_sharing_read_v10('profile',pt) IS NOT NULL OR public.cardfolio_sharing_read_v10('binder',t) IS NOT NULL THEN RAISE EXCEPTION 'Profile revocation failed';END IF;
 r:=public.cardfolio_sharing_owner_v10('publish',bid,'link',false,NULL,rev);t:=(r#>>'{shares,0,token}')::uuid;
 EXECUTE 'reset role';UPDATE public.cardfolio_sharing_control SET enabled=false WHERE singleton;IF public.cardfolio_sharing_read_v10('binder',t) IS NOT NULL THEN RAISE EXCEPTION 'Central disable failed';END IF;
 UPDATE public.cardfolio_sharing_control SET enabled=true WHERE singleton;
 INSERT INTO public.cardfolio_account_deletions(user_id,requested_at) VALUES(a,clock_timestamp());IF public.cardfolio_sharing_read_v10('binder',t) IS NOT NULL THEN RAISE EXCEPTION 'Deletion pending leaked';END IF;DELETE FROM public.cardfolio_account_deletions WHERE user_id=a;
 -- Verify saved changes are reflected, then remove binder and verify stale authorization is purged.
 UPDATE public.cardfolio_libraries SET library=jsonb_set(fixture,'{binders,0,name}','"Updated test"'::jsonb) WHERE user_id=a;
 IF public.cardfolio_sharing_read_v10('binder',t)->>'name' IS DISTINCT FROM 'Updated test' THEN RAISE EXCEPTION 'Live saved projection failed';END IF;
 UPDATE public.cardfolio_libraries SET library=jsonb_build_object('version',2,'activeBinderId','hidden-binder','binders',jsonb_build_array(fixture#>'{binders,1}')) WHERE user_id=a;
 IF public.cardfolio_sharing_read_v10('binder',t) IS NOT NULL OR EXISTS(SELECT 1 FROM public.cardfolio_binder_shares WHERE token=t) THEN RAISE EXCEPTION 'Binder removal failed';END IF;
END $$;
ROLLBACK;
SELECT 'PASS: disabled switch, owner/anon isolation, allowlist, hidden prices, live revision, links, rotation, revocation, profile, deletion pause, binder removal; rolled back' AS result;
