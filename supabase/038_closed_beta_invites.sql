-- V10.2: allowlist for NEW accounts. Installing this SQL alone does NOT activate Auth Hook.
BEGIN;
CREATE TABLE IF NOT EXISTS public.cardfolio_beta_invites (
 slot smallint PRIMARY KEY CHECK (slot BETWEEN 1 AND 10),
 email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND length(email) <= 254 AND email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
 enabled boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cardfolio_beta_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cardfolio_beta_invites FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT SELECT ON TABLE public.cardfolio_beta_invites TO supabase_auth_admin;
DROP POLICY IF EXISTS cardfolio_beta_auth_read ON public.cardfolio_beta_invites;
CREATE POLICY cardfolio_beta_auth_read ON public.cardfolio_beta_invites FOR SELECT TO supabase_auth_admin USING (true);
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
CREATE OR REPLACE FUNCTION public.cardfolio_before_user_created(event jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $hook$
DECLARE address text:=lower(btrim(event->'user'->>'email'));
 provider text:=event->'user'->'app_metadata'->>'provider';
BEGIN
 IF address IS NOT NULL AND provider IN ('email','google')
 AND (event->'user'->>'is_anonymous') IS NOT DISTINCT FROM 'false'
 AND EXISTS (SELECT 1 FROM public.cardfolio_beta_invites i WHERE i.email=address AND i.enabled)
 THEN RETURN '{}'::jsonb; END IF;
 RETURN jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Cardfolio beta: cadastro somente por convite.'));
END; $hook$;
REVOKE ALL ON FUNCTION public.cardfolio_before_user_created(jsonb) FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.cardfolio_before_user_created(jsonb) TO supabase_auth_admin;
NOTIFY pgrst,'reload schema';
COMMIT;
