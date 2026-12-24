-- Optional admin-only read-only diagnostic. No link tokens, URLs, UUIDs or private card names returned.
WITH shared AS (
 SELECT s.visibility, public.cardfolio_share_binder_v10(s.user_id,s.binder_id) AS binder
 FROM public.cardfolio_binder_shares s
)
SELECT binder->>'name' AS binder_name, visibility, counts.cards,
 counts.catalog_images_available, counts.cards-counts.catalog_images_available AS without_approved_image
FROM shared CROSS JOIN LATERAL (
 SELECT count(*) AS cards,
 count(*) FILTER (WHERE public.cardfolio_share_card_v10(c,false)->>'image' IS NOT NULL) AS catalog_images_available
 FROM jsonb_array_elements(binder->'slots') x(c)
 WHERE jsonb_typeof(c)='object' AND jsonb_typeof(c->'name')='string' AND c->'demo' IS DISTINCT FROM 'true'::jsonb
) counts WHERE binder IS NOT NULL ORDER BY binder_name,visibility;
