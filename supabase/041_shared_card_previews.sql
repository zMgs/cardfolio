-- V10.2.1: per-card consent for bounded JPEG previews; originals and paths never public.
BEGIN;
DO $stage$ BEGIN IF public.cardfolio_share_enabled_v10() THEN RAISE EXCEPTION 'Disable sharing before installation'; END IF; END $stage$;
CREATE TABLE IF NOT EXISTS public.cardfolio_shared_card_previews (
 user_id uuid NOT NULL, binder_id text NOT NULL, card_id text NOT NULL CHECK(length(card_id) BETWEEN 1 AND 100),
 source_key text NOT NULL CHECK(source_key ~ '^[0-9a-f]{64}$'),
 preview text NOT NULL CHECK(length(preview) BETWEEN 16 AND 32000 AND preview ~ '^/9j/[A-Za-z0-9+/]*={0,2}$'),
 PRIMARY KEY(user_id,binder_id,card_id),
 FOREIGN KEY(user_id,binder_id) REFERENCES public.cardfolio_binder_shares(user_id,binder_id) ON DELETE CASCADE
);
ALTER TABLE public.cardfolio_shared_card_previews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_shared_card_previews FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.cardfolio_card_source_v10(c jsonb,u uuid) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE v text; prefix text:='cf-image:v1:'||u::text||'/cards/'; bytes bytea;
BEGIN
 IF jsonb_typeof(c) IS DISTINCT FROM 'object' OR c->'demo'='true'::jsonb THEN RETURN NULL; END IF;
 v:=coalesce(nullif(c->>'imageLarge',''),nullif(c->>'imageSmall',''));
 IF v IS NULL OR length(v)>180000 THEN RETURN NULL; END IF;
 IF left(v,length(prefix))=prefix AND substring(v from length(prefix)+1) ~ '^[0-9a-f]{64}(-[1-9][0-9]*)?[.]jpg$' THEN RETURN substring(v from length(prefix)+1 for 64); END IF;
 IF v !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' THEN RETURN NULL; END IF;
 BEGIN bytes:=decode(split_part(v,',',2),'base64'); EXCEPTION WHEN OTHERS THEN RETURN NULL; END;
 IF length(bytes)<8 OR substring(bytes from 1 for 3)<>decode('ffd8ff','hex') OR substring(bytes from length(bytes)-1 for 2)<>decode('ffd9','hex') THEN RETURN NULL; END IF;
 RETURN encode(sha256(bytes),'hex');
END $$;
CREATE OR REPLACE FUNCTION public.cardfolio_card_preview_prune_v10() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM public.cardfolio_shared_card_previews s WHERE s.user_id=NEW.user_id AND NOT EXISTS (
  SELECT 1 FROM jsonb_array_elements(NEW.library->'binders') x(b)
  WHERE b->>'id'=s.binder_id AND (SELECT count(*) FROM jsonb_array_elements(b->'slots') y(c) WHERE c->>'id'=s.card_id)=1
  AND EXISTS(SELECT 1 FROM jsonb_array_elements(b->'slots') y(c) WHERE c->>'id'=s.card_id AND public.cardfolio_card_source_v10(c,NEW.user_id)=s.source_key)
 ); RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cardfolio_card_preview_prune_v10 ON public.cardfolio_libraries;
CREATE TRIGGER cardfolio_card_preview_prune_v10 AFTER UPDATE OF library ON public.cardfolio_libraries FOR EACH ROW EXECUTE FUNCTION public.cardfolio_card_preview_prune_v10();
CREATE OR REPLACE FUNCTION public.cardfolio_card_preview_visibility_v10() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.visibility IS DISTINCT FROM OLD.visibility THEN DELETE FROM public.cardfolio_shared_card_previews WHERE user_id=NEW.user_id AND binder_id=NEW.binder_id; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cardfolio_card_preview_visibility_v10 ON public.cardfolio_binder_shares;
CREATE TRIGGER cardfolio_card_preview_visibility_v10 AFTER UPDATE OF visibility ON public.cardfolio_binder_shares FOR EACH ROW EXECUTE FUNCTION public.cardfolio_card_preview_visibility_v10();
CREATE OR REPLACE FUNCTION public.cardfolio_card_preview_owner_v10(p_action text,p_binder text DEFAULT NULL,p_card text DEFAULT NULL,p_revision bigint DEFAULT NULL,p_source text DEFAULT NULL,p_preview text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); rev bigint; b jsonb; c jsonb; source text;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=u AND email_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Verified account required' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('status','publish','revoke','revoke_binder') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF p_action<>'status' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||u::text,0));
  IF NOT public.cardfolio_account_writable() THEN RAISE EXCEPTION 'Account read only' USING ERRCODE='42501'; END IF;
  IF p_binder IS NULL OR length(p_binder) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Invalid binder'; END IF;
  IF p_action='revoke_binder' THEN DELETE FROM public.cardfolio_shared_card_previews WHERE user_id=u AND binder_id=p_binder;
  ELSE
   IF p_card IS NULL OR length(p_card) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid card'; END IF;
   IF p_action='revoke' THEN DELETE FROM public.cardfolio_shared_card_previews WHERE user_id=u AND binder_id=p_binder AND card_id=p_card;
   ELSE
    IF NOT public.cardfolio_share_enabled_v10() THEN RAISE EXCEPTION 'Sharing disabled' USING ERRCODE='42501'; END IF;
    SELECT revision INTO rev FROM public.cardfolio_libraries WHERE user_id=u FOR SHARE;
    IF rev IS NULL OR p_revision IS DISTINCT FROM rev THEN RAISE EXCEPTION 'Refresh saved binder first'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.cardfolio_binder_shares s WHERE s.user_id=u AND s.binder_id=p_binder AND (s.visibility='link' OR EXISTS(SELECT 1 FROM public.cardfolio_public_profiles p WHERE p.user_id=u))) THEN RAISE EXCEPTION 'Shared binder required' USING ERRCODE='42501'; END IF;
    b:=public.cardfolio_share_binder_v10(u,p_binder);
    IF b IS NULL OR (SELECT count(*) FROM jsonb_array_elements(b->'slots') x(card) WHERE card->>'id'=p_card)<>1 THEN RAISE EXCEPTION 'Card not found'; END IF;
    SELECT card INTO c FROM jsonb_array_elements(b->'slots') x(card) WHERE card->>'id'=p_card;
    source:=public.cardfolio_card_source_v10(c,u);
    IF source IS NULL OR source IS DISTINCT FROM p_source OR NOT public.cardfolio_cover_jpeg_v10(p_preview) THEN RAISE EXCEPTION 'Invalid card preview'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.cardfolio_shared_card_previews WHERE user_id=u AND binder_id=p_binder AND card_id=p_card) AND (SELECT count(*) FROM public.cardfolio_shared_card_previews WHERE user_id=u)>=75 THEN RAISE EXCEPTION 'Preview limit reached'; END IF;
    INSERT INTO public.cardfolio_shared_card_previews(user_id,binder_id,card_id,source_key,preview) VALUES(u,p_binder,p_card,source,p_preview)
    ON CONFLICT(user_id,binder_id,card_id) DO UPDATE SET source_key=excluded.source_key,preview=excluded.preview;
   END IF;
  END IF;
 END IF;
 RETURN jsonb_build_object('cards',coalesce((SELECT jsonb_agg(jsonb_build_object('binderId',binder_id,'cardId',card_id)) FROM public.cardfolio_shared_card_previews WHERE user_id=u),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_card_source_v10(jsonb,uuid),public.cardfolio_card_preview_prune_v10(),public.cardfolio_card_preview_visibility_v10(),public.cardfolio_card_preview_owner_v10(text,text,text,bigint,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_card_preview_owner_v10(text,text,text,bigint,text,text) TO authenticated;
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
  SELECT coalesce(jsonb_agg(CASE WHEN cp.preview IS NOT NULL AND jsonb_typeof(public.cardfolio_share_card_v10(c,s.show_prices))='object' THEN public.cardfolio_share_card_v10(c,s.show_prices)||jsonb_build_object('cardPreview',cp.preview) ELSE public.cardfolio_share_card_v10(c,s.show_prices) END ORDER BY ord),'[]'::jsonb) INTO items
  FROM jsonb_array_elements(b->'slots') WITH ORDINALITY AS x(c,ord)
  LEFT JOIN public.cardfolio_shared_card_previews cp ON cp.user_id=s.user_id AND cp.binder_id=s.binder_id AND cp.card_id=c->>'id' AND cp.source_key=public.cardfolio_card_source_v10(c,s.user_id)
   AND (SELECT count(*) FROM jsonb_array_elements(b->'slots') q(qc) WHERE qc->>'id'=cp.card_id)=1;
  result:=jsonb_build_object('kind','binder','name',public.cardfolio_share_text_v10(b->'name',50),'ownerName',coalesce(p.display_name,'Colecionador'),'gridSize',n,'color',CASE WHEN b->>'customColor' ~ '^#[0-9A-Fa-f]{6}$' THEN b->>'customColor' ELSE CASE b->>'color' WHEN 'emerald' THEN '#276d65' WHEN 'cobalt' THEN '#305c9f' WHEN 'rose' THEN '#9d3c69' WHEN 'amber' THEN '#9c6831' WHEN 'slate' THEN '#525b70' ELSE '#6750bf' END END,'slots',items,'showPrices',s.show_prices);
  IF s.visibility='public' THEN result:=result||jsonb_build_object('profileToken',p.token); END IF;
  RETURN result;
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) TO anon,authenticated;
DO $audit$ BEGIN
 IF has_table_privilege('anon','public.cardfolio_shared_card_previews','SELECT') OR has_table_privilege('authenticated','public.cardfolio_shared_card_previews','SELECT') OR has_function_privilege('anon','public.cardfolio_card_preview_owner_v10(text,text,text,bigint,text,text)','EXECUTE') OR NOT has_function_privilege('authenticated','public.cardfolio_card_preview_owner_v10(text,text,text,bigint,text,text)','EXECUTE') OR NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public) THEN RAISE EXCEPTION 'Preview grants invalid'; END IF;
END $audit$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'PASS: preview infrastructure and private grants' AS result;
