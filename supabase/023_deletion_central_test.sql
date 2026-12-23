-- Admin SQL Editor only. All changes rolled back. No Auth/Storage deletion or real email.
BEGIN;
DO $$
DECLARE a uuid; b uuid; lease uuid:=gen_random_uuid(); rejected boolean; act text; r jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.cardfolio_deletion_control WHERE singleton AND mode='disabled') THEN RAISE EXCEPTION 'Disable centrally before test'; END IF;
 SELECT id INTO a FROM auth.users WHERE id NOT IN (SELECT user_id FROM public.cardfolio_account_deletions) AND id NOT IN (SELECT user_id FROM public.cardfolio_deletion_challenges) ORDER BY id LIMIT 1;
 SELECT id INTO b FROM auth.users WHERE id<>a AND id NOT IN (SELECT user_id FROM public.cardfolio_account_deletions) ORDER BY id LIMIT 1;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'Need two accounts without pending deletion, one without challenge history'; END IF;
 FOREACH act IN ARRAY ARRAY['send','attempt','begin','claim'] LOOP
  IF public.cardfolio_deletion_step_v85(a,act,lease)->>'state' IS DISTINCT FROM 'blocked' THEN RAISE EXCEPTION 'Disabled gate failed: %',act; END IF;
 END LOOP;
 IF (public.cardfolio_deletion_step_v85(a,'status',NULL)->>'deletion_enabled')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'Disabled status failed'; END IF;
 UPDATE public.cardfolio_deletion_control SET mode='test',test_user=a WHERE singleton;
 IF public.cardfolio_deletion_step_v85(b,'send',NULL)->>'state' IS DISTINCT FROM 'blocked' THEN RAISE EXCEPTION 'Test owner isolation failed'; END IF;
 IF public.cardfolio_deletion_step_v85(a,'send',NULL)->>'state' IS DISTINCT FROM 'send_allowed' THEN RAISE EXCEPTION 'Test send failed'; END IF;
 IF public.cardfolio_deletion_step_v85(a,'attempt',NULL)->>'state' IS DISTINCT FROM 'attempt_allowed' THEN RAISE EXCEPTION 'Test attempt failed'; END IF;
 -- Simulate successful OTP verification at service boundary only, never invoke Auth.
 IF public.cardfolio_deletion_step_v85(a,'begin',NULL)->>'state' IS DISTINCT FROM 'waiting' THEN RAISE EXCEPTION 'Test begin failed'; END IF;
 UPDATE public.cardfolio_deletion_control SET mode='disabled',test_user=NULL WHERE singleton;
 r:=public.cardfolio_deletion_step_v85(a,'status',NULL);
 IF r->>'state' IS DISTINCT FROM 'waiting' OR (r->>'deletion_enabled')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'Paused state lost'; END IF;
 IF public.cardfolio_deletion_step_v85(a,'cancel',NULL)->>'state' IS DISTINCT FROM 'none' THEN RAISE EXCEPTION 'Cancel during pause failed'; END IF;
 -- Mode all is visible only within this uncommitted transaction.
 UPDATE public.cardfolio_deletion_control SET mode='all',test_user=NULL WHERE singleton;
 IF (public.cardfolio_deletion_step_v85(b,'status',NULL)->>'deletion_enabled')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Global gate failed'; END IF;
 INSERT INTO public.cardfolio_account_deletions(user_id,requested_at) VALUES(a,clock_timestamp()-interval '61 seconds');
 IF public.cardfolio_deletion_step_v85(a,'claim',lease)->>'state' IS DISTINCT FROM 'claimed' THEN RAISE EXCEPTION 'Claim failed'; END IF;
 PERFORM public.cardfolio_deletion_files_v85(a,lease); -- read only
 UPDATE public.cardfolio_deletion_control SET mode='disabled',test_user=NULL WHERE singleton;
 rejected:=false;
 BEGIN PERFORM public.cardfolio_deletion_files_v85(a,lease); EXCEPTION WHEN insufficient_privilege THEN rejected:=true; END;
 IF NOT rejected THEN RAISE EXCEPTION 'Storage authorization remained open'; END IF;
 IF public.cardfolio_deletion_step_v85(a,'claim',gen_random_uuid())->>'state' IS DISTINCT FROM 'blocked' THEN RAISE EXCEPTION 'New claim allowed while paused'; END IF;
 IF public.cardfolio_deletion_step_v85(a,'cancel',NULL)->>'state' IS DISTINCT FROM 'deleting' THEN RAISE EXCEPTION 'Partial deletion unlocked'; END IF;
 PERFORM public.cardfolio_deletion_step_v85(a,'release',lease);
 IF EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=a AND lease_token IS NOT NULL) THEN RAISE EXCEPTION 'Release during pause failed'; END IF;
 -- Missing control row also fails closed.
 DELETE FROM public.cardfolio_deletion_control WHERE singleton;
 IF public.cardfolio_deletion_step_v85(b,'send',NULL)->>'state' IS DISTINCT FROM 'blocked' THEN RAISE EXCEPTION 'Missing row allowed deletion'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS: central disabled/test/all, owner isolation, cancel, pause/resume boundary, missing row; rolled back' AS result;
