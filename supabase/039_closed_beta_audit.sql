-- V10.2: corrected hosted Supabase SQL Editor audit. Run as one batch.
-- No role switching or permission changes. Hook logic is tested as SQL Editor role.
-- Real Auth service invocation must still be tested via signup after hook activation.
BEGIN;
SELECT * FROM (VALUES
 ('RLS enabled',(SELECT relrowsecurity FROM pg_class WHERE oid='public.cardfolio_beta_invites'::regclass)),
 ('anon table private',NOT has_table_privilege('anon','public.cardfolio_beta_invites','SELECT,INSERT,UPDATE,DELETE')),
 ('authenticated table private',NOT has_table_privilege('authenticated','public.cardfolio_beta_invites','SELECT,INSERT,UPDATE,DELETE')),
 ('hook invoker',(SELECT NOT prosecdef FROM pg_proc WHERE oid='public.cardfolio_before_user_created(jsonb)'::regprocedure)),
 ('hook auth only',has_function_privilege('supabase_auth_admin','public.cardfolio_before_user_created(jsonb)','EXECUTE') AND NOT has_function_privilege('anon','public.cardfolio_before_user_created(jsonb)','EXECUTE') AND NOT has_function_privilege('authenticated','public.cardfolio_before_user_created(jsonb)','EXECUTE') AND NOT has_function_privilege('service_role','public.cardfolio_before_user_created(jsonb)','EXECUTE')),
 ('auth read only',has_table_privilege('supabase_auth_admin','public.cardfolio_beta_invites','SELECT') AND NOT has_table_privilege('supabase_auth_admin','public.cardfolio_beta_invites','INSERT,UPDATE,DELETE'))
) AS audit(check_name,ok);
DO $audit$
BEGIN
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.cardfolio_beta_invites'::regclass)
 OR (SELECT prosecdef FROM pg_proc WHERE oid='public.cardfolio_before_user_created(jsonb)'::regprocedure)
 OR has_table_privilege('anon','public.cardfolio_beta_invites','SELECT,INSERT,UPDATE,DELETE')
 OR has_table_privilege('authenticated','public.cardfolio_beta_invites','SELECT,INSERT,UPDATE,DELETE')
 OR has_function_privilege('anon','public.cardfolio_before_user_created(jsonb)','EXECUTE')
 OR has_function_privilege('authenticated','public.cardfolio_before_user_created(jsonb)','EXECUTE')
 OR has_function_privilege('service_role','public.cardfolio_before_user_created(jsonb)','EXECUTE')
 OR NOT has_function_privilege('supabase_auth_admin','public.cardfolio_before_user_created(jsonb)','EXECUTE')
 OR NOT has_table_privilege('supabase_auth_admin','public.cardfolio_beta_invites','SELECT')
 OR has_table_privilege('supabase_auth_admin','public.cardfolio_beta_invites','INSERT,UPDATE,DELETE')
 THEN RAISE EXCEPTION 'Beta permission audit failed'; END IF;
END; $audit$;
DO $policy_audit$
BEGIN
 IF NOT has_schema_privilege('supabase_auth_admin','public','USAGE') OR NOT EXISTS (
  SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='cardfolio_beta_invites'
  AND policyname='cardfolio_beta_auth_read' AND cmd='SELECT'
  AND roles=ARRAY['supabase_auth_admin'::name] AND qual='true'
 ) THEN RAISE EXCEPTION 'Auth hook schema or RLS policy missing'; END IF;
END; $policy_audit$;
DO $test$
DECLARE r jsonb; p text; e text;
BEGIN
 BEGIN
  -- Temporary fixtures; the inner block ALWAYS rolls back its changes.
  DELETE FROM public.cardfolio_beta_invites;
  INSERT INTO public.cardfolio_beta_invites(slot,email,enabled) VALUES
   (1,'allowed@example.invalid',true),(2,'disabled@example.invalid',false);

 BEGIN
  INSERT INTO public.cardfolio_beta_invites(slot,email) VALUES(11,'excess@example.invalid');
  RAISE EXCEPTION 'Slot 11 unexpectedly accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.cardfolio_beta_invites(slot,email) VALUES(3,'allowed@example.invalid');
  RAISE EXCEPTION 'Duplicate invite unexpectedly accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;


 FOREACH p IN ARRAY ARRAY['email','google'] LOOP
  r:=public.cardfolio_before_user_created(jsonb_build_object('user',jsonb_build_object('email',' ALLOWED@example.invalid ','is_anonymous',false,'app_metadata',jsonb_build_object('provider',p))));
  IF r IS DISTINCT FROM '{}'::jsonb THEN RAISE EXCEPTION 'Invited provider blocked: %',p; END IF;
  FOREACH e IN ARRAY ARRAY['unknown@example.invalid','disabled@example.invalid','allowed+alias@example.invalid',''] LOOP
   r:=public.cardfolio_before_user_created(jsonb_build_object('user',jsonb_build_object('email',e,'is_anonymous',false,'app_metadata',jsonb_build_object('provider',p))));
   IF r#>>'{error,http_code}' IS DISTINCT FROM '403' THEN RAISE EXCEPTION 'Uninvited signup accepted'; END IF;
  END LOOP;
 END LOOP;
 r:=public.cardfolio_before_user_created('{"user":{"email":"allowed@example.invalid","is_anonymous":true,"app_metadata":{"provider":"google"}}}');
 IF r#>>'{error,http_code}' IS DISTINCT FROM '403' THEN RAISE EXCEPTION 'Anonymous signup accepted'; END IF;
 r:=public.cardfolio_before_user_created('{"user":{"email":"allowed@example.invalid","is_anonymous":false,"app_metadata":{"provider":"github"}}}');
 IF r#>>'{error,http_code}' IS DISTINCT FROM '403' THEN RAISE EXCEPTION 'Other provider accepted'; END IF;
 r:=public.cardfolio_before_user_created('{}');
 IF r#>>'{error,http_code}' IS DISTINCT FROM '403' THEN RAISE EXCEPTION 'Missing user accepted'; END IF;

  RAISE SQLSTATE 'ZB001' USING MESSAGE='Rollback successful synthetic fixtures';
 EXCEPTION WHEN SQLSTATE 'ZB001' THEN NULL;
 END;
END; $test$;
SELECT 'PASS' AS result,
 'Permission and RLS metadata plus synthetic hook logic as SQL Editor role; fixtures rolled back; real Auth signup pending' AS detail;
ROLLBACK;
