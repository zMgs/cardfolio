-- V10.0.1: catalog URL normalization only. No share or library records changed.
BEGIN;
CREATE OR REPLACE FUNCTION public.cardfolio_share_image_v10(v text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH normalized AS (
  SELECT CASE WHEN length(v)<=512 AND v ~ '^https://cards\.scryfall\.io/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)[?][0-9]{9,12}$'
   THEN split_part(v,'?',1) ELSE v END AS url
 )
 SELECT CASE WHEN length(url)<=512 AND url ~ '^https://(cards\.scryfall\.io|assets\.tcgdex\.net|images\.ygoprodeck\.com|images\.apitcg\.com|tcgplayer-cdn\.tcgplayer\.com|product-images\.tcgplayer\.com|optcgapi\.com|www\.optcgapi\.com|world\.digimoncard\.com|images\.digimoncard\.io|cdn\.lorcana-api\.com|api\.lorcana-api\.com|lorcana-api\.com|en\.onepiece-cardgame\.com|www\.onepiece-cardgame\.com|onepiece-cardgame\.com)/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)$' AND url !~ '\.\.' THEN url ELSE NULL END FROM normalized
$$;
REVOKE ALL ON FUNCTION public.cardfolio_share_image_v10(text) FROM PUBLIC,anon,authenticated,service_role;
-- Transaction aborts if a boundary check fails. No account data is changed.
DO $check$
DECLARE base text := 'https://cards.scryfall.io/normal/front/a/b/ab123456-1234-4567-8123-123456789abc.jpg';
 bad text; projected jsonb;
BEGIN
 IF public.cardfolio_share_image_v10(base||'?1734825600') IS DISTINCT FROM base OR public.cardfolio_share_image_v10(base) IS DISTINCT FROM base THEN RAISE EXCEPTION 'Scryfall image normalization failed'; END IF;
 IF public.cardfolio_share_image_v10('https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp') IS DISTINCT FROM 'https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp' THEN RAISE EXCEPTION 'Other catalog regression'; END IF;
 FOREACH bad IN ARRAY ARRAY[base||'?token=secret',base||'?1734825600&token=secret',base||'?1734825600#secret',base||'?123', 'https://cards.scryfall.io.evil.test/a.jpg?1734825600', 'https://cards.scryfall.io/a/../x.jpg?1734825600', 'https://user@cards.scryfall.io/a.jpg?1734825600', 'https://cards.scryfall.io:444/a.jpg?1734825600', 'https://cards.scryfall.io/a%2fb.jpg?1734825600', 'https://project.supabase.co/storage/v1/object/sign/a.jpg?1734825600', 'cf-image:v1:private', 'data:image/jpeg;base64,123', 'https://assets.tcgdex.net/a.jpg?1734825600'] LOOP
  IF public.cardfolio_share_image_v10(bad) IS NOT NULL THEN RAISE EXCEPTION 'Unexpected image accepted'; END IF;
 END LOOP;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Test','imageLarge','cf-image:v1:private','originalArt',jsonb_build_object('large',base||'?1734825600'),'priceBrl',10,'acquisitionBrl',25),false);
 IF projected->>'image' IS DISTINCT FROM base OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'Card projection failed'; END IF;
 IF has_function_privilege('anon','public.cardfolio_share_image_v10(text)','EXECUTE') OR has_function_privilege('authenticated','public.cardfolio_share_image_v10(text)','EXECUTE') OR has_function_privilege('service_role','public.cardfolio_share_image_v10(text)','EXECUTE') THEN RAISE EXCEPTION 'Helper exposed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public) THEN RAISE EXCEPTION 'Private bucket not preserved'; END IF;
END $check$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'PASS: Scryfall numeric suffix, private image rejection, price isolation and helper grants' AS result;
