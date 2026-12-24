-- V10.1.0: shared catalog budgets and private Storage quota. No data deletion.
BEGIN;
CREATE TABLE IF NOT EXISTS public.cardfolio_catalog_budget_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 token_hash bytea CHECK(token_hash IS NULL OR octet_length(token_hash)=32)
);
INSERT INTO public.cardfolio_catalog_budget_control(singleton) VALUES(true) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.cardfolio_catalog_budget (
 kind text PRIMARY KEY CHECK(kind IN ('catalog','legacy','image','myp')),
 minute_at timestamptz NOT NULL DEFAULT '-infinity', minute_count int NOT NULL DEFAULT 0 CHECK(minute_count>=0),
 day_at date NOT NULL DEFAULT '-infinity', day_count int NOT NULL DEFAULT 0 CHECK(day_count>=0)
);
INSERT INTO public.cardfolio_catalog_budget(kind) VALUES('catalog'),('legacy'),('image'),('myp') ON CONFLICT DO NOTHING;
ALTER TABLE public.cardfolio_catalog_budget_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cardfolio_catalog_budget ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_catalog_budget_control,public.cardfolio_catalog_budget FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.cardfolio_catalog_reserve_v10(p_kind text,p_token text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $budget$
DECLARE expected bytea; r public.cardfolio_catalog_budget%ROWTYPE; now_at timestamptz; m timestamptz; d date; max_m int; max_d int;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('catalog','legacy','image','myp') OR p_token IS NULL OR p_token !~ '^cfb_[a-f0-9]{64}$' THEN RETURN false; END IF;
 SELECT token_hash INTO expected FROM public.cardfolio_catalog_budget_control WHERE singleton;
 IF expected IS NULL OR expected IS DISTINCT FROM sha256(convert_to(p_token,'UTF8')) THEN RETURN false; END IF;
 SELECT * INTO r FROM public.cardfolio_catalog_budget WHERE kind=p_kind FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 now_at:=clock_timestamp(); m:=date_trunc('minute',now_at); d:=(now_at AT TIME ZONE 'UTC')::date;
 max_m:=CASE p_kind WHEN 'catalog' THEN 30 WHEN 'legacy' THEN 30 WHEN 'image' THEN 180 ELSE 8 END;
 max_d:=CASE p_kind WHEN 'catalog' THEN 300 WHEN 'legacy' THEN 500 WHEN 'image' THEN 3000 ELSE 80 END;
 IF r.minute_at IS DISTINCT FROM m THEN r.minute_count:=0; END IF;
 IF r.day_at IS DISTINCT FROM d THEN r.day_count:=0; END IF;
 IF r.minute_count>=max_m OR r.day_count>=max_d THEN RETURN false; END IF;
 UPDATE public.cardfolio_catalog_budget SET minute_at=m,minute_count=r.minute_count+1,day_at=d,day_count=r.day_count+1 WHERE kind=p_kind;
 RETURN true;
END; $budget$;
REVOKE ALL ON FUNCTION public.cardfolio_catalog_reserve_v10(text,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_catalog_reserve_v10(text,text) TO anon;
-- Storage quota: enforce on insertion, do not touch existing files or change read/delete rights.
-- Serializes new object metadata inserts across accounts. Requires READ COMMITTED.
CREATE OR REPLACE FUNCTION public.cardfolio_storage_quota_v10(p_name text) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $quota$
DECLARE u uuid:=auth.uid(); own_count bigint; all_count bigint;
BEGIN
 IF u IS NULL OR NOT public.cardfolio_safe_path(p_name,u) OR current_setting('transaction_isolation')<>'read committed' THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-storage-quota-v10',0));
 SELECT count(*),count(*) FILTER (WHERE split_part(name,'/',1)=u::text) INTO all_count,own_count FROM storage.objects WHERE bucket_id='cardfolio-images';
 RETURN own_count<75 AND all_count<700;
END; $quota$;
REVOKE ALL ON FUNCTION public.cardfolio_storage_quota_v10(text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_storage_quota_v10(text) TO authenticated;
DROP POLICY IF EXISTS cardfolio_storage_quota_v10 ON storage.objects;
CREATE POLICY cardfolio_storage_quota_v10 ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (bucket_id<>'cardfolio-images' OR public.cardfolio_storage_quota_v10(name));
-- Bound DB fallback payloads; NOT VALID preserves existing large documents.
-- Only new/updated rows are checked. Audit first: if any existing row exceeds 8 MiB, raise limit before applying.
DO $check$ BEGIN
 IF EXISTS(SELECT 1 FROM public.cardfolio_libraries WHERE octet_length(library::text)>8388608) THEN RAISE EXCEPTION 'Existing collection exceeds proposed 8 MiB limit; review before installing'; END IF;
END; $check$;
ALTER TABLE public.cardfolio_libraries DROP CONSTRAINT IF EXISTS cardfolio_library_beta_payload;
ALTER TABLE public.cardfolio_libraries ADD CONSTRAINT cardfolio_library_beta_payload CHECK(octet_length(library::text)<=8388608) NOT VALID;
NOTIFY pgrst,'reload schema';
COMMIT;
