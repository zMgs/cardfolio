-- Read-only: no images, tokens, email, paths or IDs returned. Run as SQL Editor administrator.
SELECT public.cardfolio_share_enabled_v10() AS sharing_enabled;
WITH listed AS (
 SELECT s.user_id,s.binder_id,l.revision,public.cardfolio_share_binder_v10(s.user_id,s.binder_id) AS b
 FROM public.cardfolio_binder_shares s JOIN public.cardfolio_libraries l ON l.user_id=s.user_id
 WHERE s.visibility='public'
)
SELECT left(x.b->>'name',50) AS binder_name,x.revision,
 CASE WHEN coalesce(x.b->>'coverImage','')='' THEN 'none'
 WHEN x.b->>'coverImage' LIKE 'cf-image:v1:%' THEN 'private_storage'
 WHEN x.b->>'coverImage' LIKE 'data:image/jpeg;base64,%' THEN 'inline_jpeg' ELSE 'other' END AS source_type,
 public.cardfolio_cover_source_v10(x.b) IS NOT NULL AS source_accepted,
 c.user_id IS NOT NULL AS consent_exists,
 coalesce(c.preview IS NOT NULL AND c.source_key=public.cardfolio_cover_source_v10(x.b),false) AS preview_current,
 coalesce(public.cardfolio_cover_jpeg_v10(c.preview),false) AS preview_jpeg_valid
FROM listed x LEFT JOIN public.cardfolio_shared_covers c ON c.user_id=x.user_id AND c.binder_id=x.binder_id
ORDER BY binder_name;
