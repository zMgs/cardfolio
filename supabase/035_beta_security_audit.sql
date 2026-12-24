-- Audit + rollback test. No changes persist. No Storage API calls.
BEGIN;
SELECT 'private budget tables' AS check_name,
 NOT has_table_privilege('anon','public.cardfolio_catalog_budget','SELECT') AND NOT has_table_privilege('authenticated','public.cardfolio_catalog_budget_control','SELECT') AS ok
UNION ALL SELECT 'budget RLS',bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.cardfolio_catalog_budget'::regclass,'public.cardfolio_catalog_budget_control'::regclass)
UNION ALL SELECT 'anon budget only',has_function_privilege('anon','public.cardfolio_catalog_reserve_v10(text,text)','EXECUTE') AND NOT has_function_privilege('authenticated','public.cardfolio_catalog_reserve_v10(text,text)','EXECUTE')
UNION ALL SELECT 'quota owner role only',NOT has_function_privilege('anon','public.cardfolio_storage_quota_v10(text)','EXECUTE') AND has_function_privilege('authenticated','public.cardfolio_storage_quota_v10(text)','EXECUTE')
UNION ALL SELECT 'quota restrictive insert',EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='cardfolio_storage_quota_v10' AND permissive='RESTRICTIVE' AND cmd='INSERT')
UNION ALL SELECT 'private bucket',EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND public=false)
UNION ALL SELECT 'library payload guard',EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.cardfolio_libraries'::regclass AND conname='cardfolio_library_beta_payload');
UPDATE public.cardfolio_catalog_budget_control SET token_hash=sha256(convert_to('cfb_'||repeat('a',64),'UTF8')) WHERE singleton;
UPDATE public.cardfolio_catalog_budget SET minute_at='-infinity',day_at='-infinity',minute_count=0,day_count=0;
DO $test$ DECLARE t text:='cfb_'||repeat('a',64); i int; BEGIN
 IF public.cardfolio_catalog_reserve_v10('catalog','invalid') OR public.cardfolio_catalog_reserve_v10('catalog','cfb_'||repeat('b',64)) OR public.cardfolio_catalog_reserve_v10('invalid',t) THEN RAISE EXCEPTION 'invalid token or scope accepted'; END IF;
 IF NOT public.cardfolio_catalog_reserve_v10('catalog',t) THEN RAISE EXCEPTION 'valid token denied'; END IF;
 UPDATE public.cardfolio_catalog_budget SET minute_at=date_trunc('minute',clock_timestamp()),minute_count=30 WHERE kind='catalog';
 IF public.cardfolio_catalog_reserve_v10('catalog',t) THEN RAISE EXCEPTION 'minute limit not enforced'; END IF;
 UPDATE public.cardfolio_catalog_budget SET minute_at='-infinity',day_at=(clock_timestamp() AT TIME ZONE 'UTC')::date,day_count=300 WHERE kind='catalog';
 IF public.cardfolio_catalog_reserve_v10('catalog',t) THEN RAISE EXCEPTION 'day limit not enforced'; END IF;
 IF NOT public.cardfolio_catalog_reserve_v10('legacy',t) THEN RAISE EXCEPTION 'independent scope denied'; END IF;
 IF public.cardfolio_storage_quota_v10('invalid-path') THEN RAISE EXCEPTION 'invalid path accepted'; END IF;
END; $test$;
SELECT 'PASS: token, scopes, shared minute/day budget, invalid storage path; rolled back' AS result;
ROLLBACK;
