-- V9.0.8.2. Installs a deletion workflow; does not delete any accounts or files.
BEGIN;
CREATE TABLE IF NOT EXISTS public.cardfolio_account_deletions (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 started_at timestamptz,
 lease_until timestamptz,
 lease_token uuid
);
ALTER TABLE public.cardfolio_account_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_account_deletions FROM public,anon,authenticated;
-- The server verifies email reauthentication before calling the service-only RPC.
CREATE OR REPLACE FUNCTION public.cardfolio_account_writable() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid())
 AND NOT EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=auth.uid());
$$;
CREATE OR REPLACE FUNCTION public.cardfolio_account_exists() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid()); $$;
REVOKE ALL ON FUNCTION public.cardfolio_account_writable(),public.cardfolio_account_exists() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_account_writable(),public.cardfolio_account_exists() TO authenticated;
-- Reads remain available until final deletion; writes are frozen only for an account that requested deletion.
DO $$ DECLARE t text; op text; BEGIN
 FOREACH t IN ARRAY ARRAY['cardfolio_libraries','cardfolio_profiles'] LOOP
  FOREACH op IN ARRAY ARRAY['insert','update','delete'] LOOP
   EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I','deletion_block_'||op,t);
   EXECUTE format('CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR %s TO authenticated %s','deletion_block_'||op,t,op,
    CASE op WHEN 'insert' THEN 'WITH CHECK ((select public.cardfolio_account_writable()))' WHEN 'update' THEN 'USING ((select public.cardfolio_account_writable())) WITH CHECK ((select public.cardfolio_account_writable()))' ELSE 'USING ((select public.cardfolio_account_writable()))' END);
  END LOOP;
 END LOOP;
END $$;
DROP POLICY IF EXISTS deletion_block_insert ON storage.objects;
CREATE POLICY deletion_block_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (bucket_id <> 'cardfolio-images' OR (select public.cardfolio_account_writable()));
DROP POLICY IF EXISTS deletion_block_update ON storage.objects;
CREATE POLICY deletion_block_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (bucket_id <> 'cardfolio-images' OR (select public.cardfolio_account_writable())) WITH CHECK (bucket_id <> 'cardfolio-images' OR (select public.cardfolio_account_writable()));
DROP POLICY IF EXISTS deletion_block_delete ON storage.objects;
CREATE POLICY deletion_block_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (bucket_id <> 'cardfolio-images' OR (select public.cardfolio_account_writable()));
DROP POLICY IF EXISTS deletion_block_stale_read ON storage.objects;
CREATE POLICY deletion_block_stale_read ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING (bucket_id <> 'cardfolio-images' OR (select public.cardfolio_account_exists()));
-- The existing security-definer commit bypasses RLS, so guard it under the existing per-owner lock.
CREATE OR REPLACE FUNCTION public.cardfolio_secure_commit(p_owner uuid,p_revision bigint,p_library jsonb,p_inline boolean default false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF auth.uid() IS NULL OR p_owner IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Account mismatch' USING errcode='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||p_owner::text,0));
 IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Account deletion pending' USING errcode='42501'; END IF;
 RETURN public.cardfolio_safe_commit(p_revision,p_library,p_inline);
END; $$;
REVOKE ALL ON FUNCTION public.cardfolio_secure_commit(uuid,bigint,jsonb,boolean) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_secure_commit(uuid,bigint,jsonb,boolean) TO authenticated;
-- Service-only state machine. No client can supply another user's ID to this RPC.
CREATE OR REPLACE FUNCTION public.cardfolio_deletion_step(p_owner uuid,p_action text,p_lease uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.cardfolio_account_deletions%ROWTYPE; n timestamptz:=clock_timestamp();
BEGIN
 IF p_owner IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_owner) THEN RAISE EXCEPTION 'Unknown account'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||p_owner::text,0));
 SELECT * INTO d FROM public.cardfolio_account_deletions WHERE user_id=p_owner;
 IF p_action='begin' THEN
  INSERT INTO public.cardfolio_account_deletions(user_id) VALUES(p_owner) ON CONFLICT DO NOTHING;
 ELSIF p_action='cancel' THEN
  IF d.started_at IS NOT NULL THEN RETURN jsonb_build_object('state','deleting'); END IF;
  DELETE FROM public.cardfolio_account_deletions WHERE user_id=p_owner;
 ELSIF p_action='claim' THEN
  IF d.user_id IS NULL THEN RETURN jsonb_build_object('state','none'); END IF;
  IF d.requested_at>n-interval '60 seconds' THEN RETURN jsonb_build_object('state','waiting','ready_at',d.requested_at+interval '60 seconds'); END IF;
  IF d.lease_until>n THEN RETURN jsonb_build_object('state','busy'); END IF;
  IF p_lease IS NULL THEN RAISE EXCEPTION 'Lease required'; END IF;
  UPDATE public.cardfolio_account_deletions SET started_at=coalesce(started_at,n),lease_until=n+interval '120 seconds',lease_token=p_lease WHERE user_id=p_owner;
  RETURN jsonb_build_object('state','claimed');
 ELSIF p_action='release' THEN
  UPDATE public.cardfolio_account_deletions SET lease_until=NULL,lease_token=NULL WHERE user_id=p_owner AND lease_token=p_lease;
 ELSIF p_action<>'status' THEN RAISE EXCEPTION 'Invalid action'; END IF;
 SELECT * INTO d FROM public.cardfolio_account_deletions WHERE user_id=p_owner;
 IF d.user_id IS NULL THEN RETURN jsonb_build_object('state','none'); END IF;
 RETURN jsonb_build_object('state',CASE WHEN d.started_at IS NOT NULL THEN 'deleting' ELSE 'waiting' END,'ready_at',d.requested_at+interval '60 seconds');
END; $$;
-- Exact owner prefix, includes covers, unused images and older path formats. Read metadata only.
CREATE OR REPLACE FUNCTION public.cardfolio_deletion_files(p_owner uuid,p_lease uuid) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=p_owner AND started_at IS NOT NULL AND lease_token=p_lease AND lease_until>clock_timestamp()) THEN RAISE EXCEPTION 'No active deletion lease'; END IF;
 RETURN ARRAY(SELECT name FROM storage.objects WHERE bucket_id='cardfolio-images' AND split_part(name,'/',1)=p_owner::text ORDER BY name LIMIT 50);
END; $$;
REVOKE ALL ON FUNCTION public.cardfolio_deletion_step(uuid,text,uuid),public.cardfolio_deletion_files(uuid,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_deletion_step(uuid,text,uuid),public.cardfolio_deletion_files(uuid,uuid) TO service_role;
COMMIT;
