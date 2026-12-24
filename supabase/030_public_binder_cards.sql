-- V10.0.2: public shelf metadata. Existing permissions, tokens and libraries are unchanged.
BEGIN;
CREATE OR REPLACE FUNCTION public.cardfolio_share_summary_v10(b jsonb, prices boolean) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE n int; total int; known int; brl numeric; usd numeric; preview text; result jsonb;
BEGIN
 n:=CASE WHEN b->'gridSize' IN ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb) THEN (b->>'gridSize')::int ELSE 3 END;
 -- Same projection as the public binder: excludes illustrative cards and private art.
 WITH cards AS MATERIALIZED (
  SELECT public.cardfolio_share_card_v10(c,prices) AS card,ord
  FROM jsonb_array_elements(b->'slots') WITH ORDINALITY AS x(c,ord)
 ), visible AS (SELECT card,ord FROM cards WHERE jsonb_typeof(card)='object')
 SELECT count(*)::int,count(card->'price')::int,
  sum((card->>'price')::numeric) FILTER (WHERE card->>'currency'='BRL'),
  sum((card->>'price')::numeric) FILTER (WHERE card->>'currency'='USD'),
  (array_agg(card->>'image' ORDER BY ord) FILTER (WHERE card->>'image' IS NOT NULL))[1]
 INTO total,known,brl,usd,preview FROM visible;
 result:=jsonb_build_object('gridSize',n,'pageCount',jsonb_array_length(b->'slots')/(n*n),'cardCount',total,
  'color',CASE WHEN b->>'customColor' ~ '^#[0-9A-Fa-f]{6}$' THEN b->>'customColor' ELSE CASE b->>'color' WHEN 'emerald' THEN '#276d65' WHEN 'cobalt' THEN '#305c9f' WHEN 'rose' THEN '#9d3c69' WHEN 'amber' THEN '#9c6831' WHEN 'slate' THEN '#525b70' ELSE '#6750bf' END END,
  'previewImage',preview,'showPrices',prices IS TRUE);
 IF prices IS TRUE THEN
  result:=result||jsonb_build_object('priceSummary',jsonb_build_object('brl',brl,'usd',usd,'unknown',total-known));
 END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.cardfolio_share_summary_v10(jsonb,boolean) FROM PUBLIC,anon,authenticated,service_role;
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
   IF b IS NOT NULL THEN items:=items||jsonb_build_array(jsonb_build_object('token',s.token,'name',public.cardfolio_share_text_v10(b->'name',50))||public.cardfolio_share_summary_v10(b,s.show_prices)); END IF;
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
-- Preserve the public RPC's original grants, and verify the new summary without touching account data.
REVOKE ALL ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cardfolio_sharing_read_v10(text,uuid) TO anon,authenticated;
DO $check$
DECLARE b jsonb; r jsonb; image text:='https://cards.scryfall.io/normal/front/a/b/test.jpg'; role_name text;
BEGIN
 b:=jsonb_build_object('name','Fixture','gridSize',2,'customColor','#123456','coverImage','cf-image:v1:private-cover','slots',jsonb_build_array(
 jsonb_build_object('name','A','priceBrl',10,'priceUsd',99,'acquisitionBrl',123,'imageLarge','cf-image:v1:private-card','originalArt',jsonb_build_object('large',image||'?1734825600')),
 jsonb_build_object('name','B','priceUsd',2.50),jsonb_build_object('name','C','myp',jsonb_build_object('min',5)),jsonb_build_object('name','D'),
 jsonb_build_object('name','Demo','demo',true,'priceBrl',1000),NULL::jsonb,NULL::jsonb,NULL::jsonb));
 r:=public.cardfolio_share_summary_v10(b,false);
 IF r?'priceSummary' OR r->>'showPrices' IS DISTINCT FROM 'false' OR r->>'cardCount' IS DISTINCT FROM '4' OR r->>'pageCount' IS DISTINCT FROM '2' OR r->>'gridSize' IS DISTINCT FROM '2' OR r->>'color' IS DISTINCT FROM '#123456' OR r->>'previewImage' IS DISTINCT FROM image OR r::text ~ '(private-cover|private-card|acquisitionBrl|priceBrl|priceUsd)' THEN RAISE EXCEPTION 'Hidden summary failed: %',r; END IF;
 r:=public.cardfolio_share_summary_v10(b,true);
 IF (r#>>'{priceSummary,brl}')::numeric IS DISTINCT FROM 15::numeric OR (r#>>'{priceSummary,usd}')::numeric IS DISTINCT FROM 2.50::numeric OR r#>>'{priceSummary,unknown}' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Currency / subtotal failed: %',r; END IF;
 r:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(NULL::jsonb)),true);
 IF r->>'cardCount' IS DISTINCT FROM '0' OR r#>'{priceSummary,brl}' IS DISTINCT FROM 'null'::jsonb OR r#>'{priceSummary,usd}' IS DISTINCT FROM 'null'::jsonb OR r->>'previewImage' IS NOT NULL THEN RAISE EXCEPTION 'Empty summary failed'; END IF;
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF has_function_privilege(role_name,'public.cardfolio_share_summary_v10(jsonb,boolean)','EXECUTE') THEN RAISE EXCEPTION 'Summary helper exposed'; END IF;
 END LOOP;
 IF NOT has_function_privilege('anon','public.cardfolio_sharing_read_v10(text,uuid)','EXECUTE') OR NOT has_function_privilege('authenticated','public.cardfolio_sharing_read_v10(text,uuid)','EXECUTE') OR NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public) THEN RAISE EXCEPTION 'Public RPC or private storage boundary changed'; END IF;
END $check$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'PASS: public binder summary, hidden prices, separate currencies, private image rejection and helper grants' AS result;
