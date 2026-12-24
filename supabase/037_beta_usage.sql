-- Read-only preflight and operational monitor; no UUIDs/emails displayed.
SELECT count(*) AS objects,
 coalesce(sum(CASE WHEN metadata->>'size' ~ '^[0-9]{1,15}$' THEN (metadata->>'size')::bigint ELSE 0 END),0) AS known_bytes,
 count(*) FILTER (WHERE NOT coalesce(metadata->>'size' ~ '^[0-9]{1,15}$',false)) AS unknown_sizes,
 count(*) FILTER (WHERE CASE WHEN metadata->>'size' ~ '^[0-9]{1,15}$' THEN (metadata->>'size')::bigint>1000000 ELSE false END) AS above_new_file_limit
FROM storage.objects WHERE bucket_id='cardfolio-images';
SELECT coalesce(max(n),0) AS largest_account_object_count FROM (SELECT count(*) n FROM storage.objects WHERE bucket_id='cardfolio-images' GROUP BY split_part(name,'/',1)) q;
SELECT count(*) AS libraries, coalesce(max(octet_length(library::text)),0) AS largest_library_bytes FROM public.cardfolio_libraries;
