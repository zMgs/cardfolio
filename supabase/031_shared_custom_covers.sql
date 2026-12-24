-- V10.0.3: explicit publication of a small JPEG derivative, never the private Storage URL.
BEGIN;
DO $stage$ BEGIN IF public.cardfolio_share_enabled_v10() THEN RAISE EXCEPTION 'Disable sharing before installing cover preview'; END IF; END $stage$;
CREATE TABLE IF NOT EXISTS public.cardfolio_shared_covers (
 user_id uuid NOT NULL, binder_id text NOT NULL,
 consent_id uuid NOT NULL DEFAULT gen_random_uuid(),
 source_key text CHECK(source_key IS NULL OR source_key ~ '^[0-9a-f]{64}$'),
 preview text CHECK(preview IS NULL OR (length(preview) BETWEEN 16 AND 32000 AND preview ~ '^/9j/[A-Za-z0-9+/]*={0,2}$')),
 PRIMARY KEY(user_id,binder_id),
 FOREIGN KEY(user_id,binder_id) REFERENCES public.cardfolio_binder_shares(user_id,binder_id) ON DELETE CASCADE,
 CHECK((source_key IS NULL)=(preview IS NULL))
);
ALTER TABLE public.cardfolio_shared_covers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_shared_covers FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.cardfolio_cover_source_v10(b jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(b->'coverImage')='string' AND length(b->>'coverImage') BETWEEN 1 AND 500000
 AND (b->>'coverImage' ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' OR b->>'coverImage' ~ '^cf-image:v1:[0-9a-f-]{36}/covers/[0-9a-f]{64}(-[1-9][0-9]*)?\.jpg$')
 THEN encode(sha256(convert_to(b->>'coverImage','UTF8')),'hex') END
$$;
CREATE OR REPLACE FUNCTION public.cardfolio_cover_jpeg_v10(v text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE bytes bytea;
BEGIN
 IF v IS NULL OR length(v) NOT BETWEEN 16 AND 32000 OR length(v)%4<>0 OR v !~ '^/9j/[A-Za-z0-9+/]*={0,2}$' THEN RETURN false; END IF;
 BEGIN bytes:=decode(v,'base64'); EXCEPTION WHEN OTHERS THEN RETURN false; END;
 RETURN length(bytes)>=8 AND substring(bytes from 1 for 3)=decode('ffd8ff','hex') AND substring(bytes from length(bytes)-1 for 2)=decode('ffd9','hex');
END $$;
-- A changed or removed original invalidates the old derivative in the same transaction.
CREATE OR REPLACE FUNCTION public.cardfolio_cover_prune_v10() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE public.cardfolio_shared_covers c SET source_key=NULL,preview=NULL
 WHERE c.user_id=NEW.user_id AND c.source_key IS NOT NULL
 AND c.source_key IS DISTINCT FROM public.cardfolio_cover_source_v10((SELECT b FROM jsonb_array_elements(NEW.library->'binders') x(b) WHERE b->>'id'=c.binder_id LIMIT 1));
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cardfolio_cover_prune_v10 ON public.cardfolio_libraries;
CREATE TRIGGER cardfolio_cover_prune_v10 AFTER UPDATE OF library ON public.cardfolio_libraries FOR EACH ROW EXECUTE FUNCTION public.cardfolio_cover_prune_v10();
CREATE OR REPLACE FUNCTION public.cardfolio_cover_unlist_v10() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.visibility<>'public' THEN DELETE FROM public.cardfolio_shared_covers WHERE user_id=NEW.user_id AND binder_id=NEW.binder_id; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cardfolio_cover_unlist_v10 ON public.cardfolio_binder_shares;
CREATE TRIGGER cardfolio_cover_unlist_v10 AFTER UPDATE OF visibility ON public.cardfolio_binder_shares FOR EACH ROW EXECUTE FUNCTION public.cardfolio_cover_unlist_v10();
CREATE OR REPLACE FUNCTION public.cardfolio_cover_owner_v10(p_action text,p_binder text DEFAULT NULL,p_revision bigint DEFAULT NULL,p_preview text DEFAULT NULL,p_consent uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); rev bigint; source text; r jsonb;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('status','enable','refresh','disable') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF p_action<>'status' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||u::text,0));
  IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Account read only' USING ERRCODE='42501'; END IF;
  IF p_binder IS NULL OR char_length(p_binder) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Invalid binder'; END IF;
  IF p_action='disable' THEN DELETE FROM public.cardfolio_shared_covers WHERE user_id=u AND binder_id=p_binder;
  ELSE
   IF NOT public.cardfolio_share_enabled_v10() THEN RAISE EXCEPTION 'Sharing disabled' USING ERRCODE='42501'; END IF;
   SELECT revision INTO rev FROM public.cardfolio_libraries WHERE user_id=u FOR SHARE;
   IF rev IS NULL OR p_revision IS DISTINCT FROM rev THEN RAISE EXCEPTION 'Refresh saved binder first'; END IF;
   IF NOT EXISTS(SELECT 1 FROM public.cardfolio_binder_shares s JOIN public.cardfolio_public_profiles p ON p.user_id=s.user_id WHERE s.user_id=u AND s.binder_id=p_binder AND s.visibility='public') THEN RAISE EXCEPTION 'Public binder required' USING ERRCODE='42501'; END IF;
   source:=public.cardfolio_cover_source_v10(public.cardfolio_share_binder_v10(u,p_binder));
   IF source IS NULL OR NOT public.cardfolio_cover_jpeg_v10(p_preview) THEN RAISE EXCEPTION 'Invalid cover preview'; END IF;
   IF p_action='enable' THEN
    INSERT INTO public.cardfolio_shared_covers(user_id,binder_id,source_key,preview) VALUES(u,p_binder,source,p_preview)
    ON CONFLICT(user_id,binder_id) DO UPDATE SET source_key=excluded.source_key,preview=excluded.preview,consent_id=gen_random_uuid();
   ELSE
    UPDATE public.cardfolio_shared_covers SET source_key=source,preview=p_preview WHERE user_id=u AND binder_id=p_binder AND consent_id=p_consent;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cover consent revoked' USING ERRCODE='42501'; END IF;
   END IF;
  END IF;
 END IF;
 SELECT jsonb_build_object('enabled',public.cardfolio_share_enabled_v10(),'covers',coalesce(jsonb_agg(jsonb_build_object('binderId',c.binder_id,'consent',c.consent_id,'hasPreview',c.preview IS NOT NULL AND c.source_key=src.key,'needsRefresh',src.key IS NOT NULL AND (c.preview IS NULL OR c.source_key IS DISTINCT FROM src.key)) ORDER BY c.binder_id),'[]'::jsonb)) INTO r
 FROM public.cardfolio_shared_covers c CROSS JOIN LATERAL (SELECT public.cardfolio_cover_source_v10(public.cardfolio_share_binder_v10(u,c.binder_id)) AS key) src WHERE c.user_id=u;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_cover_source_v10(jsonb),public.cardfolio_cover_jpeg_v10(text),public.cardfolio_cover_prune_v10(),public.cardfolio_cover_unlist_v10(),public.cardfolio_cover_owner_v10(text,text,bigint,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_cover_owner_v10(text,text,bigint,text,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.cardfolio_sharing_read_v10(p_kind text,p_token uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.cardfolio_binder_shares%ROWTYPE; p public.cardfolio_public_profiles%ROWTYPE; b jsonb; item jsonb; items jsonb:='[]'::jsonb; n int; result jsonb; cover text;
BEGIN
 IF p_token IS NULL OR NOT public.cardfolio_share_enabled_v10() THEN RETURN NULL; END IF;
 IF p_kind='profile' THEN
  SELECT * INTO p FROM public.cardfolio_public_profiles WHERE token=p_token;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=p.user_id AND (started_at IS NOT NULL OR requested_at>statement_timestamp()-interval '15 minutes')) THEN RETURN NULL; END IF;
  FOR s IN SELECT * FROM public.cardfolio_binder_shares WHERE user_id=p.user_id AND visibility='public' ORDER BY binder_id LIMIT 50 LOOP
   b:=public.cardfolio_share_binder_v10(p.user_id,s.binder_id);
   IF b IS NOT NULL THEN
    SELECT c.preview INTO cover FROM public.cardfolio_shared_covers c WHERE c.user_id=s.user_id AND c.binder_id=s.binder_id AND c.source_key=public.cardfolio_cover_source_v10(b);
    items:=items||jsonb_build_array(jsonb_build_object('token',s.token,'name',public.cardfolio_share_text_v10(b->'name',50))||public.cardfolio_share_summary_v10(b,s.show_prices)||CASE WHEN cover IS NOT NULL THEN jsonb_build_object('coverPreview',cover) ELSE '{}'::jsonb END);
   END IF;
  END LOOP;
  RETURN jsonb_build_object('kind','profile','name',p.display_name,'binders',items);
 ELSIF p_kind='binder' THEN
  SELECT * INTO s FROM public.cardfolio_binder_shares WHERE token=p_token;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=s.user_id AND (started_at IS NOT NULL OR requested_at>statement_timestamp()-interval '15 minutes')) THEN RETURN NULL; END IF;
  SELECT * INTO p FROM public.cardfolio_public_profiles WHERE user_id=s.user_id;
  IF s.visibility='public' AND p.user_id IS NULL THEN RETURN NULL; END IF;
  b:=public.cardfolio_share_binder_v10(s.user_id,s.binder_id);
  IF b IS NULL THEN RETURN NULL; END IF;
  n:=CASE WHEN b->'gridSize' IN ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb) THEN (b->>'gridSize')::int ELSE 3 END;
  SELECT coalesce(jsonb_agg(public.cardfolio_share_card_v10(c,s.show_prices) ORDER BY ord),'[]'::jsonb) INTO items FROM jsonb_array_elements(b->'slots') WITH ORDINALITY AS x(c,ord);
  result:=jsonb_build_object('kind','binder','name',public.cardfolio_share_text_v10(b->'name',50),'ownerName',coalesce(p.display_name,'Colecionador'),'gridSize',n,'color',CASE WHEN b->>'customColor' ~ '^#[0-9A-Fa-f]{6}$' THEN b->>'customColor' ELSE CASE b->>'color' WHEN 'emerald' THEN '#276d65' WHEN 'cobalt' THEN '#305c9f' WHEN 'rose' THEN '#9d3c69' WHEN 'amber' THEN '#9c6831' WHEN 'slate' THEN '#525b70' ELSE '#6750bf' END END,'slots',items,'showPrices',s.show_prices);
  IF s.visibility='public' THEN result:=result||jsonb_build_object('profileToken',p.token); END IF;
  RETURN result;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.cardfolio_sharing_owner_v10(p_action text,p_binder text DEFAULT NULL,p_visibility text DEFAULT NULL,p_prices boolean DEFAULT false,p_name text DEFAULT NULL,p_revision bigint DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); rev bigint; result jsonb; enabled boolean;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('status','export','profile_on','profile_off','publish','revoke','rotate') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF p_action NOT IN ('status','export') THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||u::text,0));
  IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Account read only' USING ERRCODE='42501'; END IF;
 END IF;
 enabled:=public.cardfolio_share_enabled_v10();
 IF p_action IN ('profile_on','publish','rotate') AND NOT enabled THEN RAISE EXCEPTION 'Sharing disabled' USING ERRCODE='42501'; END IF;
 IF p_action='profile_on' THEN
  IF p_name IS NULL OR char_length(btrim(p_name)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Invalid display name'; END IF;
  INSERT INTO public.cardfolio_public_profiles(user_id,display_name) VALUES(u,btrim(p_name)) ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name;
 ELSIF p_action='profile_off' THEN
  DELETE FROM public.cardfolio_binder_shares WHERE user_id=u AND visibility='public';
  DELETE FROM public.cardfolio_public_profiles WHERE user_id=u;
 ELSIF p_action='revoke' THEN
  DELETE FROM public.cardfolio_binder_shares WHERE user_id=u AND binder_id=p_binder;
 ELSIF p_action IN ('publish','rotate') THEN
  SELECT revision INTO rev FROM public.cardfolio_libraries WHERE user_id=u FOR SHARE;
  IF p_binder IS NULL OR char_length(p_binder) NOT BETWEEN 1 AND 80 OR rev IS NULL OR p_revision IS DISTINCT FROM rev OR public.cardfolio_share_binder_v10(u,p_binder) IS NULL THEN RAISE EXCEPTION 'Refresh saved binder first'; END IF;
  IF p_action='rotate' THEN
   UPDATE public.cardfolio_binder_shares SET token=gen_random_uuid() WHERE user_id=u AND binder_id=p_binder;
   IF NOT FOUND THEN RAISE EXCEPTION 'Share not found'; END IF;
  ELSE
   IF p_visibility IS NULL OR p_visibility NOT IN ('link','public') OR p_prices IS NULL THEN RAISE EXCEPTION 'Invalid visibility'; END IF;
   IF p_visibility='public' AND NOT EXISTS(SELECT 1 FROM public.cardfolio_public_profiles WHERE user_id=u) THEN RAISE EXCEPTION 'Enable profile first'; END IF;
   INSERT INTO public.cardfolio_binder_shares(user_id,binder_id,visibility,show_prices) VALUES(u,p_binder,p_visibility,p_prices)
   ON CONFLICT(user_id,binder_id) DO UPDATE SET visibility=excluded.visibility,show_prices=excluded.show_prices,
    token=CASE WHEN cardfolio_binder_shares.visibility<>excluded.visibility THEN gen_random_uuid() ELSE cardfolio_binder_shares.token END;
  END IF;
 END IF;
 SELECT jsonb_build_object('enabled',enabled,'profile',(SELECT jsonb_build_object('name',display_name)||CASE WHEN p_action='export' THEN '{}'::jsonb ELSE jsonb_build_object('token',token) END FROM public.cardfolio_public_profiles WHERE user_id=u),
 'shares',coalesce((SELECT jsonb_agg(jsonb_build_object('binderId',binder_id,'visibility',visibility,'showPrices',show_prices,'publishCover',EXISTS(SELECT 1 FROM public.cardfolio_shared_covers c WHERE c.user_id=cardfolio_binder_shares.user_id AND c.binder_id=cardfolio_binder_shares.binder_id))||CASE WHEN p_action='export' THEN '{}'::jsonb ELSE jsonb_build_object('token',token) END ORDER BY binder_id) FROM public.cardfolio_binder_shares WHERE user_id=u),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint) TO authenticated;
DO $audit$
DECLARE role_name text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public) THEN RAISE EXCEPTION 'Private bucket required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.cardfolio_shared_covers'::regclass AND relrowsecurity) THEN RAISE EXCEPTION 'Cover RLS missing'; END IF;
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_table_privilege(role_name,'public.cardfolio_shared_covers','SELECT,INSERT,UPDATE,DELETE') OR has_function_privilege(role_name,'public.cardfolio_cover_source_v10(jsonb)','EXECUTE') OR has_function_privilege(role_name,'public.cardfolio_cover_jpeg_v10(text)','EXECUTE') THEN RAISE EXCEPTION 'Cover table/helper exposed'; END IF;
 END LOOP;
 IF has_function_privilege('anon','public.cardfolio_cover_owner_v10(text,text,bigint,text,uuid)','EXECUTE') OR NOT has_function_privilege('authenticated','public.cardfolio_cover_owner_v10(text,text,bigint,text,uuid)','EXECUTE') THEN RAISE EXCEPTION 'Owner RPC grants invalid'; END IF;
END $audit$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'PASS: private cover table, RLS, owner-only RPC, private bucket' AS result;
