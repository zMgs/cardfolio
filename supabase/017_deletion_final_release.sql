-- V9.0.8.4: challenge limits and expiration. No destructive account action here.
BEGIN;
CREATE TABLE IF NOT EXISTS public.cardfolio_deletion_challenges (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 window_start timestamptz NOT NULL,
 last_send timestamptz,
 sends integer NOT NULL DEFAULT 0 CHECK (sends BETWEEN 0 AND 3),
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
 active boolean NOT NULL DEFAULT false
);
ALTER TABLE public.cardfolio_deletion_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cardfolio_deletion_challenges FROM public,anon,authenticated;
-- An expired unstarted request no longer blocks writes, even without a browser open.
CREATE OR REPLACE FUNCTION public.cardfolio_account_writable() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid())
 AND NOT EXISTS(SELECT 1 FROM public.cardfolio_account_deletions WHERE user_id=auth.uid()
 AND (started_at IS NOT NULL OR requested_at>statement_timestamp()-interval '15 minutes'));
$$;
REVOKE ALL ON FUNCTION public.cardfolio_account_writable() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_account_writable() TO authenticated;
CREATE OR REPLACE FUNCTION public.cardfolio_deletion_step(p_owner uuid,p_action text,p_lease uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.cardfolio_account_deletions%ROWTYPE; c public.cardfolio_deletion_challenges%ROWTYPE; n timestamptz;
BEGIN
 IF p_owner IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users WHERE id=p_owner) THEN RAISE EXCEPTION 'Unknown account'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('cardfolio-image:'||p_owner::text,0));
 n:=clock_timestamp();
 -- Only unstarted requests expire. Never unlock a partially deleted account.
 DELETE FROM public.cardfolio_account_deletions WHERE user_id=p_owner AND started_at IS NULL AND requested_at<=n-interval '15 minutes';
 SELECT * INTO d FROM public.cardfolio_account_deletions WHERE user_id=p_owner;
 IF p_action IN ('send','attempt','begin') THEN
  IF d.user_id IS NOT NULL THEN
   RETURN jsonb_build_object('state',CASE WHEN d.started_at IS NOT NULL THEN 'deleting' ELSE 'waiting' END,'ready_at',d.requested_at+interval '60 seconds','expires_at',CASE WHEN d.started_at IS NULL THEN d.requested_at+interval '15 minutes' ELSE NULL END);
  END IF;
  INSERT INTO public.cardfolio_deletion_challenges(user_id,window_start) VALUES(p_owner,n) ON CONFLICT DO NOTHING;
  UPDATE public.cardfolio_deletion_challenges SET window_start=n, sends=0, attempts=0, active=(active AND last_send IS NOT NULL AND last_send>n-interval '10 minutes') WHERE user_id=p_owner AND window_start<=n-interval '15 minutes';
  SELECT * INTO c FROM public.cardfolio_deletion_challenges WHERE user_id=p_owner;
  IF p_action='send' THEN
   IF c.sends>=3 OR (c.last_send IS NOT NULL AND c.last_send>n-interval '60 seconds') THEN RETURN jsonb_build_object('state','rate_limited'); END IF;
   UPDATE public.cardfolio_deletion_challenges SET sends=sends+1,last_send=n,active=true WHERE user_id=p_owner;
   RETURN jsonb_build_object('state','send_allowed');
  END IF;
  IF NOT c.active OR c.last_send IS NULL OR c.last_send<=n-interval '10 minutes' THEN RETURN jsonb_build_object('state','challenge_required'); END IF;
  IF p_action='attempt' THEN
   IF c.attempts>=5 THEN RETURN jsonb_build_object('state','rate_limited'); END IF;
   UPDATE public.cardfolio_deletion_challenges SET attempts=attempts+1 WHERE user_id=p_owner;
   RETURN jsonb_build_object('state','attempt_allowed');
  END IF;
  -- Called only by the server after Supabase verifies the OTP and owner.
  IF c.attempts=0 THEN RETURN jsonb_build_object('state','challenge_required'); END IF;
  UPDATE public.cardfolio_deletion_challenges SET active=false WHERE user_id=p_owner;
  INSERT INTO public.cardfolio_account_deletions(user_id,requested_at) VALUES(p_owner,n) ON CONFLICT DO NOTHING;
 ELSIF p_action='cancel' THEN
  IF d.started_at IS NOT NULL THEN RETURN jsonb_build_object('state','deleting'); END IF;
  DELETE FROM public.cardfolio_account_deletions WHERE user_id=p_owner;
  UPDATE public.cardfolio_deletion_challenges SET active=false WHERE user_id=p_owner;
 ELSIF p_action='claim' THEN
  IF d.user_id IS NULL THEN RETURN jsonb_build_object('state','none'); END IF;
  IF d.requested_at>n-interval '60 seconds' THEN RETURN jsonb_build_object('state','waiting','ready_at',d.requested_at+interval '60 seconds','expires_at',CASE WHEN d.started_at IS NULL THEN d.requested_at+interval '15 minutes' ELSE NULL END); END IF;
  IF d.lease_until>n THEN RETURN jsonb_build_object('state','busy'); END IF;
  IF p_lease IS NULL THEN RAISE EXCEPTION 'Lease required'; END IF;
  UPDATE public.cardfolio_account_deletions SET started_at=coalesce(started_at,n),lease_until=n+interval '120 seconds',lease_token=p_lease WHERE user_id=p_owner;
  RETURN jsonb_build_object('state','claimed');
 ELSIF p_action='release' THEN
  UPDATE public.cardfolio_account_deletions SET lease_until=NULL,lease_token=NULL WHERE user_id=p_owner AND lease_token=p_lease;
 ELSIF p_action<>'status' THEN RAISE EXCEPTION 'Invalid action'; END IF;
 SELECT * INTO d FROM public.cardfolio_account_deletions WHERE user_id=p_owner;
 IF d.user_id IS NULL THEN RETURN jsonb_build_object('state','none'); END IF;
 RETURN jsonb_build_object('state',CASE WHEN d.started_at IS NOT NULL THEN 'deleting' ELSE 'waiting' END,'ready_at',d.requested_at+interval '60 seconds','expires_at',CASE WHEN d.started_at IS NULL THEN d.requested_at+interval '15 minutes' ELSE NULL END);
END; $$;
REVOKE ALL ON FUNCTION public.cardfolio_deletion_step(uuid,text,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cardfolio_deletion_step(uuid,text,uuid) TO service_role;
COMMIT;
