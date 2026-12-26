-- V10.3.6: add exact public SWUDB card image directory. Staging first.
-- No table, row, share token, RLS policy, storage grant or public RPC change.
BEGIN;
CREATE OR REPLACE FUNCTION public.cardfolio_share_image_v10(v text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $body$
 WITH normalized AS (
  SELECT CASE WHEN length(v)<=512 AND v ~ '^https://cards\.scryfall\.io/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)[?][0-9]{9,12}$'
   THEN split_part(v,'?',1) ELSE v END AS url
 )
 SELECT CASE WHEN url ~ '[?#[:space:]]' OR url ~ '[.][.]' THEN NULL
 WHEN length(url)<=512 AND url ~ '^https://repositorio[.]sbrauble[.]com/arquivos/in/(?:pokemon_bkp/cd|onepiece)/[0-9]+/[A-Za-z0-9_-]+[.](?:[Jj][Pp][Ee]?[Gg]|[Pp][Nn][Gg]|[Ww][Ee][Bb][Pp])$' THEN url
 WHEN length(url)<=200 AND url ~ '^https://cdn[.]swu-db[.]com/images/cards/[A-Z0-9]{2,8}/[A-Z0-9]{1,8}(-b)?[.]png[.]com/s1/(240|480|960)/[a-f0-9]{32}[.]avif$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://cmsassets[.]rgpub[.]io/sanity/images/dsfx7636/game_data_live/[a-f0-9]{40}-[0-9]+x[0-9]+[.](png|jpg|webp)$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://images[.]pokemontcg[.]io/(mcd19/6|mcd21/25)(_hires)?[.]png$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://img[.]mypcards[.]com/img/[1-9][0-9]{0,2}/[0-9]+/([A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+){0,2})/(?:\1_(?:pt|en|ja|jp|es|fr|de|it|ko|zh|zhs|zht)(?:-[0-9]{9,12})?|[0-9]+_in_1000x1000)[.](jpg|jpeg|png|webp)$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://img[.]mypcards[.]com/produtos/[1-9][0-9]{0,9}_(pt|en)[.](jpg|jpeg|png|webp)$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://(cards\.scryfall\.io|assets\.tcgdex\.net|images\.ygoprodeck\.com|images\.apitcg\.com|tcgplayer-cdn\.tcgplayer\.com|product-images\.tcgplayer\.com|optcgapi\.com|www\.optcgapi\.com|world\.digimoncard\.com|images\.digimoncard\.io|cdn\.lorcana-api\.com|api\.lorcana-api\.com|lorcana-api\.com|en\.onepiece-cardgame\.com|www\.onepiece-cardgame\.com|onepiece-cardgame\.com)/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)$' AND url !~ '\.\.' THEN url ELSE NULL END FROM normalized
$body$;
REVOKE ALL ON FUNCTION public.cardfolio_share_image_v10(text) FROM PUBLIC,anon,authenticated,service_role;
-- Synthetic checks; any failure aborts the transaction, preserving the old function.
DO $check$
DECLARE
 base text := 'https://repositorio.sbrauble.com/arquivos/in/pokemon_bkp/cd/733/698e09fa03c1f-3n26j-ti9u4-1042aaeb8bf2a24b91068afb6e9668be.jpg';
 brook text := 'https://repositorio.sbrauble.com/arquivos/in/onepiece/51/67ddeb4b91f83-lx2me-0g9tf-b02a35c05e26b000cad17f1fefe66201.jpg';
 scry text := 'https://cards.scryfall.io/normal/front/a/b/test.jpg';
 bad text; good text; projected jsonb; summary jsonb;
 public_urls text[]:=ARRAY[
 'https://cdn.swu-db.com/images/cards/JTL/016.png',
 'https://cdn.swu-db.com/images/cards/JTL/016-b.png',
 'https://img.mypcards.com/img/3/303/yugioh_bpt-007/yugioh_bpt-007_en.jpg',
 'https://img.mypcards.com/produtos/12345_pt.jpg',
 'https://img.cardcorpus.com/s1/480/dc6b25b072c2ecba06f01a957c674d41.avif',
 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/687c273217cd94067be9625a7f85b61d108a6293-744x1039.png',
 'https://images.pokemontcg.io/mcd21/25_hires.png'];
BEGIN
 FOREACH good IN ARRAY public_urls LOOP
  IF public.cardfolio_share_image_v10(good) IS DISTINCT FROM good THEN RAISE EXCEPTION 'New public image rejected: %',good; END IF;
  projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Fixture','imageLarge',good,'acquisitionBrl',25,'priceBrl',10),false);
  IF projected->>'image' IS DISTINCT FROM good OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'Public card projection failed'; END IF;
  summary:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(jsonb_build_object('name','Fixture','imageLarge',good))),false);
  IF summary->>'previewImage' IS DISTINCT FROM good OR summary?'priceSummary' THEN RAISE EXCEPTION 'Public shelf projection failed'; END IF;
  IF public.cardfolio_share_image_v10(good||'?token=private') IS NOT NULL OR public.cardfolio_share_image_v10(good||'#secret') IS NOT NULL THEN RAISE EXCEPTION 'Private query or fragment accepted'; END IF;
 END LOOP;
 IF public.cardfolio_share_image_v10('https://img.mypcards.com/img/3/303/a/b_en.jpg') IS NOT NULL OR public.cardfolio_share_image_v10('https://img.cardcorpus.com/admin.avif') IS NOT NULL OR public.cardfolio_share_image_v10('https://cmsassets.rgpub.io/private.png') IS NOT NULL THEN RAISE EXCEPTION 'Unlisted path accepted'; END IF;
 IF public.cardfolio_share_image_v10(base) IS DISTINCT FROM base
 OR public.cardfolio_share_image_v10(replace(base,'.jpg','.WEBP')) IS DISTINCT FROM replace(base,'.jpg','.WEBP')
 OR public.cardfolio_share_image_v10(brook) IS DISTINCT FROM brook
 OR public.cardfolio_share_image_v10(replace(brook,'.jpg','.PNG')) IS DISTINCT FROM replace(brook,'.jpg','.PNG')
 OR public.cardfolio_share_image_v10(scry||'?1734825600') IS DISTINCT FROM scry
 OR public.cardfolio_share_image_v10('https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp') IS DISTINCT FROM 'https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp'
 THEN RAISE EXCEPTION 'Valid catalog URL rejected'; END IF;
 FOREACH bad IN ARRAY ARRAY[
  replace(base,'https:','http:'), replace(base,'repositorio.sbrauble.com','repositorio.sbrauble.com.invalid'),
  replace(base,'repositorio.sbrauble.com','user@repositorio.sbrauble.com'), replace(base,'repositorio.sbrauble.com','repositorio.sbrauble.com:444'),
  replace(base,'pokemon_bkp','other'),replace(base,'/733/','/../733/'),replace(base,'/733/','/abc/'),replace(base,'.jpg','.svg'),
  replace(base,'698e09','%36%39%38e09'), base||'?token=private',base||'#private',
  replace(brook,'/onepiece/','/onepiece_backup/'), replace(brook,'/51/','/../51/'), replace(brook,'/51/','/51/extra/'), replace(brook,'.jpg','.svg'),
  brook||'?token=private',brook||'#private',replace(brook,'repositorio.sbrauble.com','repositorio.sbrauble.com:443'),
  'https://cdn.swu-db.com/admin.png','https://cdn.swu-db.com/images/cards/JTL/../016.png','https://cdn.swu-db.com/images/cards/JTL/016.svg','https://cdn.swu-db.com:443/images/cards/JTL/016.png',
  'https://repositorio.sbrauble.com/admin.jpg','https://127.0.0.1/x.jpg',
  'https://project.supabase.co/storage/v1/object/sign/x.jpg?token=private','cf-image:v1:private','data:image/jpeg;base64,123'
 ] LOOP
  IF public.cardfolio_share_image_v10(bad) IS NOT NULL THEN RAISE EXCEPTION 'Unexpected image accepted'; END IF;
 END LOOP;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Fixture','imageLarge',base,'acquisitionBrl',25,'priceBrl',10),false);
 IF projected->>'image' IS DISTINCT FROM base OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'Public card projection failed'; END IF;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Brook','imageLarge',brook,'acquisitionBrl',25,'priceBrl',10),false);
 IF projected->>'image' IS DISTINCT FROM brook OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'One Piece public card projection failed'; END IF;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Private','imageLarge','cf-image:v1:private'),false);
 IF projected->>'image' IS NOT NULL THEN RAISE EXCEPTION 'Private image leaked'; END IF;
 summary:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(jsonb_build_object('name','Fixture','imageLarge',base))),false);
 IF summary->>'previewImage' IS DISTINCT FROM base OR summary?'priceSummary' THEN RAISE EXCEPTION 'Public shelf projection failed'; END IF;
 summary:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(jsonb_build_object('name','Brook','imageLarge',brook))),false);
 IF summary->>'previewImage' IS DISTINCT FROM brook OR summary?'priceSummary' THEN RAISE EXCEPTION 'One Piece public shelf projection failed'; END IF;
 IF has_function_privilege('anon','public.cardfolio_share_image_v10(text)','EXECUTE') OR has_function_privilege('authenticated','public.cardfolio_share_image_v10(text)','EXECUTE') OR has_function_privilege('service_role','public.cardfolio_share_image_v10(text)','EXECUTE') THEN RAISE EXCEPTION 'Helper exposed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public) THEN RAISE EXCEPTION 'Private bucket not preserved'; END IF;
END $check$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'PASS: SWUDB and prior Multi-TCG public images; public card/shelf projection, private data and grants preserved' AS result;
 THEN url
 WHEN length(url)<=512 AND url ~ '^https://img[.]cardcorpus[.]com/s1/(240|480|960)/[a-f0-9]{32}[.]avif$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://cmsassets[.]rgpub[.]io/sanity/images/dsfx7636/game_data_live/[a-f0-9]{40}-[0-9]+x[0-9]+[.](png|jpg|webp)$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://images[.]pokemontcg[.]io/(mcd19/6|mcd21/25)(_hires)?[.]png$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://img[.]mypcards[.]com/img/[1-9][0-9]{0,2}/[0-9]+/([A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+){0,2})/(?:\1_(?:pt|en|ja|jp|es|fr|de|it|ko|zh|zhs|zht)(?:-[0-9]{9,12})?|[0-9]+_in_1000x1000)[.](jpg|jpeg|png|webp)$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://img[.]mypcards[.]com/produtos/[1-9][0-9]{0,9}_(pt|en)[.](jpg|jpeg|png|webp)$' THEN url
 WHEN length(url)<=512 AND url ~ '^https://(cards\.scryfall\.io|assets\.tcgdex\.net|images\.ygoprodeck\.com|images\.apitcg\.com|tcgplayer-cdn\.tcgplayer\.com|product-images\.tcgplayer\.com|optcgapi\.com|www\.optcgapi\.com|world\.digimoncard\.com|images\.digimoncard\.io|cdn\.lorcana-api\.com|api\.lorcana-api\.com|lorcana-api\.com|en\.onepiece-cardgame\.com|www\.onepiece-cardgame\.com|onepiece-cardgame\.com)/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)$' AND url !~ '\.\.' THEN url ELSE NULL END FROM normalized
$body$;
REVOKE ALL ON FUNCTION public.cardfolio_share_image_v10(text) FROM PUBLIC,anon,authenticated,service_role;
-- Synthetic checks; any failure aborts the transaction, preserving the old function.
DO $check$
DECLARE
 base text := 'https://repositorio.sbrauble.com/arquivos/in/pokemon_bkp/cd/733/698e09fa03c1f-3n26j-ti9u4-1042aaeb8bf2a24b91068afb6e9668be.jpg';
 brook text := 'https://repositorio.sbrauble.com/arquivos/in/onepiece/51/67ddeb4b91f83-lx2me-0g9tf-b02a35c05e26b000cad17f1fefe66201.jpg';
 scry text := 'https://cards.scryfall.io/normal/front/a/b/test.jpg';
 bad text; good text; projected jsonb; summary jsonb;
 public_urls text[]:=ARRAY[
 'https://img.mypcards.com/img/3/303/yugioh_bpt-007/yugioh_bpt-007_en.jpg',
 'https://img.mypcards.com/produtos/12345_pt.jpg',
 'https://img.cardcorpus.com/s1/480/dc6b25b072c2ecba06f01a957c674d41.avif',
 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/687c273217cd94067be9625a7f85b61d108a6293-744x1039.png',
 'https://images.pokemontcg.io/mcd21/25_hires.png'];
BEGIN
 FOREACH good IN ARRAY public_urls LOOP
  IF public.cardfolio_share_image_v10(good) IS DISTINCT FROM good THEN RAISE EXCEPTION 'New public image rejected: %',good; END IF;
  projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Fixture','imageLarge',good,'acquisitionBrl',25,'priceBrl',10),false);
  IF projected->>'image' IS DISTINCT FROM good OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'Public card projection failed'; END IF;
  summary:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(jsonb_build_object('name','Fixture','imageLarge',good))),false);
  IF summary->>'previewImage' IS DISTINCT FROM good OR summary?'priceSummary' THEN RAISE EXCEPTION 'Public shelf projection failed'; END IF;
  IF public.cardfolio_share_image_v10(good||'?token=private') IS NOT NULL OR public.cardfolio_share_image_v10(good||'#secret') IS NOT NULL THEN RAISE EXCEPTION 'Private query or fragment accepted'; END IF;
 END LOOP;
 IF public.cardfolio_share_image_v10('https://img.mypcards.com/img/3/303/a/b_en.jpg') IS NOT NULL OR public.cardfolio_share_image_v10('https://img.cardcorpus.com/admin.avif') IS NOT NULL OR public.cardfolio_share_image_v10('https://cmsassets.rgpub.io/private.png') IS NOT NULL THEN RAISE EXCEPTION 'Unlisted path accepted'; END IF;
 IF public.cardfolio_share_image_v10(base) IS DISTINCT FROM base
 OR public.cardfolio_share_image_v10(replace(base,'.jpg','.WEBP')) IS DISTINCT FROM replace(base,'.jpg','.WEBP')
 OR public.cardfolio_share_image_v10(brook) IS DISTINCT FROM brook
 OR public.cardfolio_share_image_v10(replace(brook,'.jpg','.PNG')) IS DISTINCT FROM replace(brook,'.jpg','.PNG')
 OR public.cardfolio_share_image_v10(scry||'?1734825600') IS DISTINCT FROM scry
 OR public.cardfolio_share_image_v10('https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp') IS DISTINCT FROM 'https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp'
 THEN RAISE EXCEPTION 'Valid catalog URL rejected'; END IF;
 FOREACH bad IN ARRAY ARRAY[
  replace(base,'https:','http:'), replace(base,'repositorio.sbrauble.com','repositorio.sbrauble.com.invalid'),
  replace(base,'repositorio.sbrauble.com','user@repositorio.sbrauble.com'), replace(base,'repositorio.sbrauble.com','repositorio.sbrauble.com:444'),
  replace(base,'pokemon_bkp','other'),replace(base,'/733/','/../733/'),replace(base,'/733/','/abc/'),replace(base,'.jpg','.svg'),
  replace(base,'698e09','%36%39%38e09'), base||'?token=private',base||'#private',
  replace(brook,'/onepiece/','/onepiece_backup/'), replace(brook,'/51/','/../51/'), replace(brook,'/51/','/51/extra/'), replace(brook,'.jpg','.svg'),
  brook||'?token=private',brook||'#private',replace(brook,'repositorio.sbrauble.com','repositorio.sbrauble.com:443'),
  'https://repositorio.sbrauble.com/admin.jpg','https://127.0.0.1/x.jpg',
  'https://project.supabase.co/storage/v1/object/sign/x.jpg?token=private','cf-image:v1:private','data:image/jpeg;base64,123'
 ] LOOP
  IF public.cardfolio_share_image_v10(bad) IS NOT NULL THEN RAISE EXCEPTION 'Unexpected image accepted'; END IF;
 END LOOP;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Fixture','imageLarge',base,'acquisitionBrl',25,'priceBrl',10),false);
 IF projected->>'image' IS DISTINCT FROM base OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'Public card projection failed'; END IF;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Brook','imageLarge',brook,'acquisitionBrl',25,'priceBrl',10),false);
 IF projected->>'image' IS DISTINCT FROM brook OR projected?'price' OR projected?'acquisitionBrl' THEN RAISE EXCEPTION 'One Piece public card projection failed'; END IF;
 projected:=public.cardfolio_share_card_v10(jsonb_build_object('name','Private','imageLarge','cf-image:v1:private'),false);
 IF projected->>'image' IS NOT NULL THEN RAISE EXCEPTION 'Private image leaked'; END IF;
 summary:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(jsonb_build_object('name','Fixture','imageLarge',base))),false);
 IF summary->>'previewImage' IS DISTINCT FROM base OR summary?'priceSummary' THEN RAISE EXCEPTION 'Public shelf projection failed'; END IF;
 summary:=public.cardfolio_share_summary_v10(jsonb_build_object('gridSize',1,'slots',jsonb_build_array(jsonb_build_object('name','Brook','imageLarge',brook))),false);
 IF summary->>'previewImage' IS DISTINCT FROM brook OR summary?'priceSummary' THEN RAISE EXCEPTION 'One Piece public shelf projection failed'; END IF;
 IF has_function_privilege('anon','public.cardfolio_share_image_v10(text)','EXECUTE') OR has_function_privilege('authenticated','public.cardfolio_share_image_v10(text)','EXECUTE') OR has_function_privilege('service_role','public.cardfolio_share_image_v10(text)','EXECUTE') THEN RAISE EXCEPTION 'Helper exposed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='cardfolio-images' AND NOT public) THEN RAISE EXCEPTION 'Private bucket not preserved'; END IF;
END $check$;
NOTIFY pgrst,'reload schema';
COMMIT;
SELECT 'PASS: Multi-TCG public images; public card/shelf projection, private data and grants preserved' AS result;
