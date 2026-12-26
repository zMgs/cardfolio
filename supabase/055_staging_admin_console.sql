-- Staging only. No administrator is seeded automatically.
BEGIN;
CREATE SCHEMA IF NOT EXISTS cardfolio_admin_private;
REVOKE ALL ON SCHEMA cardfolio_admin_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE cardfolio_admin_private.members (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE cardfolio_admin_private.events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 action text NOT NULL CHECK (action IN ('invite','pause','resume')),
 slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 10),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cardfolio_admin_private.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE cardfolio_admin_private.events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA cardfolio_admin_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA cardfolio_admin_private FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION cardfolio_admin_private.console(p_action text,p_slot integer,p_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id'; address text; n int; changed int; now_day date:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 IF u IS NULL OR sid IS NULL OR sid !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
  RAISE EXCEPTION 'Administrative access denied' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM cardfolio_admin_private.members m JOIN auth.users a ON a.id=m.user_id JOIN auth.sessions s ON s.user_id=a.id WHERE m.user_id=u AND m.enabled AND a.email_confirmed_at IS NOT NULL AND coalesce(a.is_anonymous,false)=false AND s.id=sid::uuid AND (s.not_after IS NULL OR s.not_after>now()) AND (a.banned_until IS NULL OR a.banned_until<=now())) THEN
  RAISE EXCEPTION 'Administrative access denied' USING ERRCODE='42501';
 END IF;
 IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Account read only' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('overview','invite','pause','resume') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF p_action='overview' THEN
  IF p_slot IS NOT NULL OR p_email IS NOT NULL THEN RAISE EXCEPTION 'Unexpected arguments'; END IF;
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-admin-invites-v1',0));
  IF p_slot IS NULL OR p_slot NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Invalid slot'; END IF;
  IF p_action='invite' THEN
   address:=lower(btrim(p_email));
   IF address IS NULL OR length(address)>254 OR address !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Invalid email'; END IF;
   IF EXISTS(SELECT 1 FROM auth.users WHERE lower(btrim(email))=address) THEN RAISE EXCEPTION 'Account already exists'; END IF;
   INSERT INTO public.cardfolio_beta_invites(slot,email,enabled) VALUES(p_slot,address,true);
  ELSE
   IF p_email IS NOT NULL THEN RAISE EXCEPTION 'Unexpected email'; END IF;
   UPDATE public.cardfolio_beta_invites SET enabled=(p_action='resume') WHERE slot=p_slot AND enabled IS DISTINCT FROM (p_action='resume');
   GET DIAGNOSTICS changed=ROW_COUNT;
   IF changed<>1 THEN RAISE EXCEPTION 'Slot not found or already in requested state'; END IF;
  END IF;
  INSERT INTO cardfolio_admin_private.events(actor,action,slot) VALUES(u,p_action,p_slot);
 END IF;
 SELECT count(*) INTO n FROM public.cardfolio_beta_invites;
 RETURN jsonb_build_object(
  'environment','staging','asOf',clock_timestamp(),
  'accounts', (SELECT count(*) FROM auth.users),
  'confirmedAccounts',(SELECT count(*) FROM auth.users WHERE email_confirmed_at IS NOT NULL),
  'libraries',(SELECT count(*) FROM public.cardfolio_libraries),
  'occupied',n,'free',10-n,'enabled',(SELECT count(*) FROM public.cardfolio_beta_invites WHERE enabled),
  'invites',(SELECT coalesce(jsonb_agg(jsonb_build_object('slot',i.slot,'email',i.email,'enabled',i.enabled,'accountExists',EXISTS(SELECT 1 FROM auth.users a WHERE lower(btrim(a.email))=i.email)) ORDER BY i.slot),'[]'::jsonb) FROM public.cardfolio_beta_invites i),
  'budget',(SELECT coalesce(jsonb_agg(jsonb_build_object('kind',kind,'used',CASE WHEN day_at=now_day THEN day_count ELSE 0 END,'limit',CASE kind WHEN 'catalog' THEN 300 WHEN 'legacy' THEN 500 WHEN 'image' THEN 3000 WHEN 'myp' THEN 80 END) ORDER BY kind),'[]'::jsonb) FROM public.cardfolio_catalog_budget),
  'storage',(SELECT jsonb_build_object('objects',count(*),'limit',700,'bytes',coalesce(sum(CASE WHEN metadata->>'size' ~ '^[0-9]{1,15}$' THEN (metadata->>'size')::bigint ELSE 0 END),0),'unknownSizes',count(*) FILTER (WHERE NOT coalesce(metadata->>'size' ~ '^[0-9]{1,15}$',false))) FROM storage.objects WHERE bucket_id='cardfolio-images'),
  'events',(SELECT coalesce(jsonb_agg(jsonb_build_object('action',e.action,'slot',e.slot,'at',e.created_at) ORDER BY e.id DESC),'[]'::jsonb) FROM (SELECT id,action,slot,created_at FROM cardfolio_admin_private.events ORDER BY id DESC LIMIT 20) e)
 );
END $fn$;
REVOKE ALL ON FUNCTION cardfolio_admin_private.console(text,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA cardfolio_admin_private TO authenticated;
GRANT EXECUTE ON FUNCTION cardfolio_admin_private.console(text,integer,text) TO authenticated;
CREATE FUNCTION public.cardfolio_admin_console_v1(p_action text DEFAULT 'overview',p_slot integer DEFAULT NULL,p_email text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
 SELECT cardfolio_admin_private.console(p_action,p_slot,p_email);
$fn$;
REVOKE ALL ON FUNCTION public.cardfolio_admin_console_v1(text,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_admin_console_v1(text,integer,text) TO authenticated;
COMMIT;
