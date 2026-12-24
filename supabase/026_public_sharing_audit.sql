-- Read-only audit. Run after 025 and before enabling the central switch.
WITH tables AS (SELECT unnest(ARRAY['cardfolio_sharing_control','cardfolio_public_profiles','cardfolio_binder_shares']) AS name),
 roles AS (SELECT unnest(ARRAY['anon','authenticated','service_role']) AS role),
 helpers AS (SELECT unnest(ARRAY['cardfolio_share_enabled_v10()','cardfolio_share_binder_v10(uuid,text)','cardfolio_share_image_v10(text)','cardfolio_share_price_v10(jsonb)','cardfolio_share_text_v10(jsonb,integer)','cardfolio_share_card_v10(jsonb,boolean)','cardfolio_share_prune_v10()']) AS name)
SELECT 'sharing disabled' AS check_name,coalesce((SELECT NOT enabled FROM public.cardfolio_sharing_control WHERE singleton),false) AS ok
UNION ALL SELECT 'three tables RLS', (SELECT count(*)=3 FROM tables t JOIN pg_class c ON c.oid=to_regclass('public.'||t.name) WHERE c.relrowsecurity)
UNION ALL SELECT 'no direct access', NOT EXISTS(SELECT 1 FROM tables t CROSS JOIN roles r WHERE has_table_privilege(r.role,'public.'||t.name,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
UNION ALL SELECT 'owner RPC authenticated only', has_function_privilege('authenticated','public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint)','EXECUTE') AND NOT has_function_privilege('anon','public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint)','EXECUTE') AND NOT has_function_privilege('service_role','public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint)','EXECUTE')
UNION ALL SELECT 'public read RPC only', has_function_privilege('anon','public.cardfolio_sharing_read_v10(text,uuid)','EXECUTE') AND has_function_privilege('authenticated','public.cardfolio_sharing_read_v10(text,uuid)','EXECUTE')
UNION ALL SELECT 'helpers not exposed', NOT EXISTS(SELECT 1 FROM helpers h CROSS JOIN roles r WHERE has_function_privilege(r.role,'public.'||h.name,'EXECUTE'))
UNION ALL SELECT 'two cascade foreign keys', (SELECT count(*)=2 FROM pg_constraint WHERE conrelid IN ('public.cardfolio_public_profiles'::regclass,'public.cardfolio_binder_shares'::regclass) AND confrelid='auth.users'::regclass AND contype='f' AND confdeltype='c')
UNION ALL SELECT 'library prune trigger', EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.cardfolio_libraries'::regclass AND tgname='cardfolio_share_prune_v10' AND tgenabled<>'D')
UNION ALL SELECT 'private library preserved', NOT has_table_privilege('anon','public.cardfolio_libraries','SELECT') AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.cardfolio_libraries'::regclass)
UNION ALL SELECT 'private profile preserved', NOT has_table_privilege('anon','public.cardfolio_profiles','SELECT') AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.cardfolio_profiles'::regclass)
UNION ALL SELECT 'private image bucket preserved', EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public)
UNION ALL SELECT 'no automatic publication', NOT EXISTS(SELECT 1 FROM public.cardfolio_public_profiles) AND NOT EXISTS(SELECT 1 FROM public.cardfolio_binder_shares);
