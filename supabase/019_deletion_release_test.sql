-- Admin only. No real OTP, file deletion or Auth deletion. All temporary changes roll back.
BEGIN;
DO $$
DECLARE a uuid; b uuid; i integer; lease uuid:=gen_random_uuid(); rejected boolean:=false;
BEGIN
 SELECT user_id INTO a FROM public.cardfolio_libraries WHERE user_id NOT IN (SELECT user_id FROM public.cardfolio_account_deletions) AND user_id NOT IN (SELECT user_id FROM public.cardfolio_deletion_challenges) ORDER BY user_id LIMIT 1;
 SELECT user_id INTO b FROM public.cardfolio_libraries WHERE user_id<>a AND user_id NOT IN (SELECT user_id FROM public.cardfolio_account_deletions) ORDER BY user_id LIMIT 1;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'Need two active accounts with saved collections and one without challenge history'; END IF;
 IF public.cardfolio_deletion_step(a,'begin',NULL)->>'state'<>'challenge_required' THEN RAISE EXCEPTION 'No challenge accepted'; END IF;
 IF public.cardfolio_deletion_step(a,'send',NULL)->>'state'<>'send_allowed' THEN RAISE EXCEPTION 'Send denied'; END IF;
 IF public.cardfolio_deletion_step(a,'send',NULL)->>'state'<>'rate_limited' THEN RAISE EXCEPTION 'Send cooldown failed'; END IF;
 FOR i IN 1..5 LOOP
  IF public.cardfolio_deletion_step(a,'attempt',NULL)->>'state'<>'attempt_allowed' THEN RAISE EXCEPTION 'Attempt denied'; END IF;
 END LOOP;
 IF public.cardfolio_deletion_step(a,'attempt',NULL)->>'state'<>'rate_limited' THEN RAISE EXCEPTION 'Attempt limit failed'; END IF;
 UPDATE public.cardfolio_deletion_challenges SET last_send=clock_timestamp()-interval '11 minutes' WHERE user_id=a;
 IF public.cardfolio_deletion_step(a,'begin',NULL)->>'state'<>'challenge_required' THEN RAISE EXCEPTION 'Expired challenge accepted'; END IF;
 UPDATE public.cardfolio_deletion_challenges SET window_start=clock_timestamp()-interval '16 minutes' WHERE user_id=a;
 IF public.cardfolio_deletion_step(a,'send',NULL)->>'state'<>'send_allowed' THEN RAISE EXCEPTION 'Window reset failed'; END IF;
 FOR i IN 2..3 LOOP
  UPDATE public.cardfolio_deletion_challenges SET last_send=clock_timestamp()-interval '61 seconds' WHERE user_id=a;
  IF public.cardfolio_deletion_step(a,'send',NULL)->>'state'<>'send_allowed' THEN RAISE EXCEPTION 'Send denied'; END IF;
 END LOOP;
 UPDATE public.cardfolio_deletion_challenges SET last_send=clock_timestamp()-interval '61 seconds' WHERE user_id=a;
 IF public.cardfolio_deletion_step(a,'send',NULL)->>'state'<>'rate_limited' THEN RAISE EXCEPTION 'Send limit failed'; END IF;
 IF public.cardfolio_deletion_step(a,'attempt',NULL)->>'state'<>'attempt_allowed' THEN RAISE EXCEPTION 'Attempt denied'; END IF;
 -- Simulates a successful proof reported by the trusted API.
 IF public.cardfolio_deletion_step(a,'begin',NULL)->>'state'<>'waiting' THEN RAISE EXCEPTION 'Begin failed'; END IF;
 IF public.cardfolio_deletion_step(a,'claim',lease)->>'state'<>'waiting' THEN RAISE EXCEPTION 'Grace bypass'; END IF;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 EXECUTE 'set local role authenticated';
 IF public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Pending account writable'; END IF;
 BEGIN PERFORM public.cardfolio_deletion_step(b,'begin',NULL); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 IF NOT rejected THEN RAISE EXCEPTION 'Client RPC access'; END IF;
 EXECUTE 'reset role';
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 EXECUTE 'set local role authenticated';
 IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Other account frozen'; END IF;
 EXECUTE 'reset role';
 UPDATE public.cardfolio_account_deletions SET requested_at=clock_timestamp()-interval '16 minutes' WHERE user_id=a;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 EXECUTE 'set local role authenticated';
 IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Expired request still freezes account'; END IF;
 EXECUTE 'reset role';
 IF public.cardfolio_deletion_step(a,'claim',lease)->>'state'<>'none' THEN RAISE EXCEPTION 'Expired request can delete'; END IF;
 -- Exercise claim/lease only; no Storage or Auth operation.
 INSERT INTO public.cardfolio_account_deletions(user_id,requested_at) VALUES(a,clock_timestamp()-interval '61 seconds');
 IF public.cardfolio_deletion_step(a,'claim',lease)->>'state'<>'claimed' THEN RAISE EXCEPTION 'Claim failed'; END IF;
 IF public.cardfolio_deletion_step(a,'claim',gen_random_uuid())->>'state'<>'busy' THEN RAISE EXCEPTION 'Parallel claim allowed'; END IF;
 PERFORM public.cardfolio_deletion_step(a,'release',gen_random_uuid());
 IF public.cardfolio_deletion_step(a,'claim',gen_random_uuid())->>'state'<>'busy' THEN RAISE EXCEPTION 'Foreign lease released'; END IF;
 UPDATE public.cardfolio_account_deletions SET requested_at=clock_timestamp()-interval '16 minutes' WHERE user_id=a;
 IF public.cardfolio_deletion_step(a,'cancel',NULL)->>'state'<>'deleting' THEN RAISE EXCEPTION 'Started operation cancelled'; END IF;
 PERFORM public.cardfolio_deletion_step(a,'release',lease);
 IF public.cardfolio_deletion_step(a,'claim',gen_random_uuid())->>'state'<>'claimed' THEN RAISE EXCEPTION 'Resume failed'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: limits, expiry, grace, account isolation, service-only RPC and lease/resume; rolled back' AS result;
