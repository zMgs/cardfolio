-- V10.0: sharing is private by default; no existing library or Storage grants change.
BEGIN;
CREATE TABLE IF NOT EXISTS public.cardfolio_sharing_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false
);
INSERT INTO public.cardfolio_sharing_control(singleton,enabled) VALUES(true,false) ON CONFLICT(singleton) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.cardfolio_public_profiles (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 token uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 display_name text NOT NULL CHECK(char_length(btrim(display_name)) BETWEEN 1 AND 80)
);
CREATE TABLE IF NOT EXISTS public.cardfolio_binder_shares (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 binder_id text NOT NULL CHECK(char_length(binder_id) BETWEEN 1 AND 80),
 token uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 visibility text NOT NULL CHECK(visibility IN ('link','public')),
 show_prices boolean NOT NULL DEFAULT false,
 PRIMARY KEY(user_id,binder_id)
);
ALTER TABLE public.cardfolio_sharing_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cardfolio_public_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cardfolio_binder_shares ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_sharing_control,public.cardfolio_public_profiles,public.cardfolio_binder_shares FROM PUBLIC,anon,authenticated,service_role;
-- Helpers are private, not executable by Data API callers.
CREATE OR REPLACE FUNCTION public.cardfolio_share_enabled_v10() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce((SELECT enabled FROM public.cardfolio_sharing_control WHERE singleton),false)
$$;
CREATE OR REPLACE FUNCTION public.cardfolio_share_binder_v10(p_owner uuid,p_binder text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; n int; cnt int;
BEGIN
 SELECT count(*) INTO cnt FROM public.cardfolio_libraries l CROSS JOIN LATERAL jsonb_array_elements(l.library->'binders') x(b)
 WHERE l.user_id=p_owner AND b->>'id'=p_binder;
 IF cnt<>1 THEN RETURN NULL; END IF;
 SELECT b INTO result FROM public.cardfolio_libraries l CROSS JOIN LATERAL jsonb_array_elements(l.library->'binders') x(b)
 WHERE l.user_id=p_owner AND b->>'id'=p_binder;
 IF jsonb_typeof(result->'slots') IS DISTINCT FROM 'array' THEN RETURN NULL; END IF;
 n:=CASE WHEN result->'gridSize' IN ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb) THEN (result->>'gridSize')::int ELSE 3 END;
 IF jsonb_array_length(result->'slots') NOT BETWEEN n*n AND 3600 OR mod(jsonb_array_length(result->'slots'),n*n)<>0 THEN RETURN NULL; END IF;
 RETURN result;
END $$;
-- Only HTTPS catalog raster paths with no query, fragment, escapes, credentials or private references.
CREATE OR REPLACE FUNCTION public.cardfolio_share_image_v10(v text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN length(v)<=512 AND v ~ '^https://(cards\.scryfall\.io|assets\.tcgdex\.net|images\.ygoprodeck\.com|images\.apitcg\.com|tcgplayer-cdn\.tcgplayer\.com|product-images\.tcgplayer\.com|optcgapi\.com|www\.optcgapi\.com|world\.digimoncard\.com|images\.digimoncard\.io|cdn\.lorcana-api\.com|api\.lorcana-api\.com|lorcana-api\.com|en\.onepiece-cardgame\.com|www\.onepiece-cardgame\.com|onepiece-cardgame\.com)/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)$' AND v !~ '\.\.' THEN v ELSE NULL END
$$;
CREATE OR REPLACE FUNCTION public.cardfolio_share_price_v10(v jsonb) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(v)='number' THEN CASE WHEN (v#>>'{}')::numeric BETWEEN 0 AND 1000000000000 THEN round((v#>>'{}')::numeric,2) END END
$$;
CREATE OR REPLACE FUNCTION public.cardfolio_share_text_v10(v jsonb,n int) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$ SELECT CASE WHEN jsonb_typeof(v)='string' THEN left(v#>>'{}',n) ELSE NULL END $$;
CREATE OR REPLACE FUNCTION public.cardfolio_share_card_v10(c jsonb,prices boolean) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE result jsonb; val numeric; src text; curr text:='BRL';
BEGIN
 IF jsonb_typeof(c) IS DISTINCT FROM 'object' OR jsonb_typeof(c->'name') IS DISTINCT FROM 'string' OR c->'demo'='true'::jsonb THEN RETURN 'null'::jsonb; END IF;
 result:=jsonb_build_object('name',public.cardfolio_share_text_v10(c->'name',120),'game',public.cardfolio_share_text_v10(c->'game',60),'setName',public.cardfolio_share_text_v10(c->'setName',110),'setCode',public.cardfolio_share_text_v10(c->'setCode',20),'collectorNumber',public.cardfolio_share_text_v10(c->'collectorNumber',40),'rarity',public.cardfolio_share_text_v10(c->'rarity',50),'language',public.cardfolio_share_text_v10(c->'language',35),'condition',public.cardfolio_share_text_v10(c->'condition',40),'foil',coalesce(c->'foil'='true'::jsonb,false),'image',coalesce(public.cardfolio_share_image_v10(c->>'imageLarge'),public.cardfolio_share_image_v10(c->>'imageSmall'),public.cardfolio_share_image_v10(c#>>'{originalArt,large}'),public.cardfolio_share_image_v10(c#>>'{originalArt,small}')));
 IF prices IS TRUE THEN
  val:=public.cardfolio_share_price_v10(c->'priceBrl');src:='Manual';
  IF val IS NULL THEN val:=public.cardfolio_share_price_v10(c#>'{myp,min}');src:='MYP Cards (API)'; END IF;
  IF val IS NULL THEN val:=public.cardfolio_share_price_v10(c->'priceUsd');src:='Referência internacional';curr:='USD'; END IF;
  IF val IS NOT NULL THEN result:=result||jsonb_build_object('price',val,'currency',curr,'priceSource',src); END IF;
 END IF;
 RETURN result;
END $$;
-- Remove stale authorization when a binder disappears (including duplicate IDs) or library is deleted.
CREATE OR REPLACE FUNCTION public.cardfolio_share_prune_v10() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN DELETE FROM public.cardfolio_binder_shares WHERE user_id=OLD.user_id; RETURN OLD; END IF;
 DELETE FROM public.cardfolio_binder_shares s WHERE s.user_id=NEW.user_id AND
 (SELECT count(*) FROM jsonb_array_elements(NEW.library->'binders') x(b) WHERE b->>'id'=s.binder_id)<>1;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cardfolio_share_prune_v10 ON public.cardfolio_libraries;
CREATE TRIGGER cardfolio_share_prune_v10 AFTER UPDATE OF library OR DELETE ON public.cardfolio_libraries FOR EACH ROW EXECUTE FUNCTION public.cardfolio_share_prune_v10();
-- Owner identity comes solely from auth.uid(); no caller-supplied owner UUID.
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
 'shares',coalesce((SELECT jsonb_agg(jsonb_build_object('binderId',binder_id,'visibility',visibility,'showPrices',show_prices)||CASE WHEN p_action='export' THEN '{}'::jsonb ELSE jsonb_build_object('token',token) END ORDER BY binder_id) FROM public.cardfolio_binder_shares WHERE user_id=u),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
-- Public projection. Only one token, never a list of accounts; no internal identifiers or raw library.
CREATE OR REPLACE FUNCTION public.cardfolio_sharing_read_v10(p_kind text,p_token uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s public.cardfolio_binder_shares%ROWTYPE; p public.cardfolio_public_profiles%ROWTYPE; b jsonb; item jsonb; items jsonb:='[]'::jsonb; n int; result jsonb;
BEGIN
 IF p_token IS NULL OR NOT public.cardfolio_share_enabled_v10() THEN RETURN NULL; END IF;
 IF p_kind='profile' THEN
  SELECT * INTO p FROM public.cardfolio_public_profiles WHERE token=p_token;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=p.user_id AND (started_at IS NOT NULL OR requested_at>statement_timestamp()-interval '15 minutes')) THEN RETURN NULL; END IF;
  FOR s IN SELECT * FROM public.cardfolio_binder_shares WHERE user_id=p.user_id AND visibility='public' ORDER BY binder_id LIMIT 50 LOOP
   b:=public.cardfolio_share_binder_v10(p.user_id,s.binder_id);
   IF b IS NOT NULL THEN items:=items||jsonb_build_array(jsonb_build_object('token',s.token,'name',public.cardfolio_share_text_v10(b->'name',50))); END IF;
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
REVOKE ALL ON FUNCTION public.cardfolio_share_enabled_v10(),public.cardfolio_share_binder_v10(uuid,text),public.cardfolio_share_image_v10(text),public.cardfolio_share_price_v10(jsonb),public.cardfolio_share_text_v10(jsonb,int),public.cardfolio_share_card_v10(jsonb,boolean),public.cardfolio_share_prune_v10(),public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint),public.cardfolio_sharing_read_v10(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_sharing_owner_v10(text,text,text,boolean,text,bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
