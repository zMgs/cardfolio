-- Cardfolio V9.0.8.4: auditoria antes e depois da exclusao.
-- SOMENTE LEITURA. Execute no SQL Editor como administrador do projeto.
-- Substitua COLE_UUID_DA_CONTA_DESCARTAVEL pelo UUID confirmado em Authentication > Users.
-- Use exatamente o mesmo UUID nas duas execucoes. Nao utilize UUID de conta real.
WITH target AS (
  SELECT 'COLE_UUID_DA_CONTA_DESCARTAVEL'::uuid AS id
), files AS (
  SELECT split_part(name, '/', 1) AS owner_prefix,
         count(*) AS file_count,
         md5(string_agg(name, E'\n' ORDER BY name)) AS file_fingerprint
  FROM storage.objects
  WHERE bucket_id = 'cardfolio-images'
  GROUP BY 1
), owners AS (
  SELECT id::text AS uid FROM target
  UNION SELECT id::text FROM auth.users
  UNION SELECT user_id::text FROM public.cardfolio_libraries
  UNION SELECT user_id::text FROM public.cardfolio_profiles
  UNION SELECT user_id::text FROM public.cardfolio_image_gc
  UNION SELECT user_id::text FROM public.cardfolio_account_deletions
 UNION SELECT user_id::text FROM public.cardfolio_deletion_challenges
  UNION SELECT owner_prefix FROM files
)
SELECT CASE WHEN o.uid = t.id::text THEN 'TESTE DESCARTAVEL' ELSE 'OUTRO USUARIO / PREFIXO' END AS account_type,
       o.uid AS user_id,
       EXISTS (SELECT 1 FROM auth.users u WHERE u.id::text = o.uid) AS auth_exists,
       (SELECT count(*) FROM auth.identities i WHERE i.user_id::text = o.uid) AS identities,
       (SELECT count(*) FROM auth.sessions s WHERE s.user_id::text = o.uid) AS sessions,
       (l.user_id IS NOT NULL) AS has_library,
       l.revision AS library_revision,
       md5(l.library::text) AS library_fingerprint,
       (p.user_id IS NOT NULL) AS has_profile,
       COALESCE(p.avatar_mode = 'custom' AND p.avatar_data IS NOT NULL, false) AS has_custom_avatar,
       md5(to_jsonb(p)::text) AS profile_fingerprint,
       COALESCE(f.file_count, 0) AS storage_files,
       f.file_fingerprint AS storage_fingerprint,
       (SELECT count(*) FROM public.cardfolio_image_gc g WHERE g.user_id::text = o.uid) AS gc_rows,
       CASE WHEN d.user_id IS NULL THEN 'none' WHEN d.started_at IS NOT NULL THEN 'deleting' WHEN d.requested_at<=statement_timestamp()-interval '15 minutes' THEN 'expired' ELSE 'waiting' END AS deletion_state,
       (SELECT count(*) FROM public.cardfolio_deletion_challenges c WHERE c.user_id::text=o.uid) AS challenge_rows
FROM owners o CROSS JOIN target t
LEFT JOIN public.cardfolio_libraries l ON l.user_id::text = o.uid
LEFT JOIN public.cardfolio_profiles p ON p.user_id::text = o.uid
LEFT JOIN public.cardfolio_account_deletions d ON d.user_id::text = o.uid
LEFT JOIN files f ON f.owner_prefix = o.uid
ORDER BY (o.uid = t.id::text) DESC, o.uid;
