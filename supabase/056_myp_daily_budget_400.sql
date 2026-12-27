-- Applied 2026-12-26 Sao Paulo to staging and production. Preserve counters and grants.
CREATE OR REPLACE FUNCTION public.cardfolio_catalog_reserve_v10(p_kind text, p_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE expected bytea; r public.cardfolio_catalog_budget%ROWTYPE; now_at timestamptz; m timestamptz; d date; max_m int; max_d int;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('catalog','legacy','image','myp') OR p_token IS NULL OR p_token !~ '^cfb_[a-f0-9]{64}$' THEN RETURN false; END IF;
 SELECT token_hash INTO expected FROM public.cardfolio_catalog_budget_control WHERE singleton;
 IF expected IS NULL OR expected IS DISTINCT FROM sha256(convert_to(p_token,'UTF8')) THEN RETURN false; END IF;
 SELECT * INTO r FROM public.cardfolio_catalog_budget WHERE kind=p_kind FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 now_at:=clock_timestamp(); m:=date_trunc('minute',now_at); d:=(now_at AT TIME ZONE 'UTC')::date;
 max_m:=CASE p_kind WHEN 'catalog' THEN 30 WHEN 'legacy' THEN 30 WHEN 'image' THEN 180 ELSE 8 END;
 max_d:=CASE p_kind WHEN 'catalog' THEN 300 WHEN 'legacy' THEN 500 WHEN 'image' THEN 3000 ELSE 400 END;
 IF r.minute_at IS DISTINCT FROM m THEN r.minute_count:=0; END IF;
 IF r.day_at IS DISTINCT FROM d THEN r.day_count:=0; END IF;
 IF r.minute_count>=max_m OR r.day_count>=max_d THEN RETURN false; END IF;
 UPDATE public.cardfolio_catalog_budget SET minute_at=m,minute_count=r.minute_count+1,day_at=d,day_count=r.day_count+1 WHERE kind=p_kind;
 RETURN true;
END; $function$;

-- Optional staging admin metric; production has no admin schema.
DO $admin$
DECLARE f text;
BEGIN
 IF to_regprocedure('cardfolio_admin_private.console(text,integer,text)') IS NOT NULL THEN
  SELECT pg_get_functiondef(to_regprocedure('cardfolio_admin_private.console(text,integer,text)')) INTO f;
  IF strpos(f, 'WHEN ''myp'' THEN 80 END') > 0 THEN
   EXECUTE replace(f, 'WHEN ''myp'' THEN 80 END', 'WHEN ''myp'' THEN 400 END');
  ELSIF strpos(f, 'WHEN ''myp'' THEN 400 END') = 0 THEN
   RAISE EXCEPTION 'Unexpected admin budget definition';
  END IF;
 END IF;
END $admin$;
