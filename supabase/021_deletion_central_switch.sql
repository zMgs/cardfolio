-- V9.0.8.5. Central fail-closed switch. Run while Vercel deletion is disabled.
-- No real account, library or Storage object is deleted by this migration.
BEGIN;
-- Refuse to strand an already-started deletion during the migration.
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE started_at IS NOT NULL) THEN
  RAISE EXCEPTION 'Resolve started deletions before migrating';
 END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.cardfolio_deletion_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 mode text NOT NULL DEFAULT 'disabled' CHECK(mode IN ('disabled','test','all')),
 test_user uuid,
 CHECK ((mode='test' AND test_user IS NOT NULL) OR (mode IN ('disabled','all') AND test_user IS NULL))
);
ALTER TABLE public.cardfolio_deletion_control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_deletion_control FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO public.cardfolio_deletion_control(singleton,mode,test_user) VALUES(true,'disabled',NULL)
 ON CONFLICT(singleton) DO UPDATE SET mode='disabled',test_user=NULL;
-- Remove the RPC names embedded in older deployments. Keep the tested state machine private.
DO $$ BEGIN
 IF to_regprocedure('public.cardfolio_deletion_step_internal_v85(uuid,text,uuid)') IS NULL THEN
  ALTER FUNCTION public.cardfolio_deletion_step(uuid,text,uuid) RENAME TO cardfolio_deletion_step_internal_v85;
 END IF;
 IF to_regprocedure('public.cardfolio_deletion_files_internal_v85(uuid,uuid)') IS NULL THEN
  ALTER FUNCTION public.cardfolio_deletion_files(uuid,uuid) RENAME TO cardfolio_deletion_files_internal_v85;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_deletion_step_internal_v85(uuid,text,uuid),public.cardfolio_deletion_files_internal_v85(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
-- A shared row lock makes a committed switch visible to subsequent RPCs; missing row means disabled.
CREATE OR REPLACE FUNCTION public.cardfolio_deletion_allowed_v85(p_owner uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ctl public.cardfolio_deletion_control%ROWTYPE;
BEGIN
 SELECT * INTO ctl FROM public.cardfolio_deletion_control WHERE singleton FOR SHARE;
 RETURN coalesce(ctl.mode='all' OR (ctl.mode='test' AND ctl.test_user=p_owner),false);
END; $$;
REVOKE ALL ON FUNCTION public.cardfolio_deletion_allowed_v85(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.cardfolio_deletion_step_v85(p_owner uuid,p_action text,p_lease uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE permitted boolean; result jsonb;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('status','send','attempt','begin','cancel','claim','release') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 permitted:=public.cardfolio_deletion_allowed_v85(p_owner);
 -- Status/cancel/release remain available for safe recovery, even while disabled.
 IF NOT permitted AND p_action IN ('send','attempt','begin','claim') THEN
  RETURN jsonb_build_object('state','blocked','deletion_enabled',false);
 END IF;
 result:=public.cardfolio_deletion_step_internal_v85(p_owner,p_action,p_lease);
 RETURN result||jsonb_build_object('deletion_enabled',permitted);
END; $$;
CREATE OR REPLACE FUNCTION public.cardfolio_deletion_files_v85(p_owner uuid,p_lease uuid) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.cardfolio_deletion_allowed_v85(p_owner) THEN RAISE EXCEPTION 'Deletion disabled centrally' USING ERRCODE='42501'; END IF;
 RETURN public.cardfolio_deletion_files_internal_v85(p_owner,p_lease);
END; $$;
REVOKE ALL ON FUNCTION public.cardfolio_deletion_step_v85(uuid,text,uuid),public.cardfolio_deletion_files_v85(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_deletion_step_v85(uuid,text,uuid),public.cardfolio_deletion_files_v85(uuid,uuid) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
