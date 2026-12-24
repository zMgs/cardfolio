-- ADMIN ONLY. Keep the populated version in Supabase, never GitHub or chat.
-- This file is read-only unless you explicitly uncomment and edit a command.
-- Add a new friend: replace the example address and select an unused slot 1–10.
-- INSERT INTO public.cardfolio_beta_invites(slot,email) VALUES (1,lower(btrim('amigo@example.invalid')));
-- More friends: use different slots, do not recycle occupied slots during beta.
-- Pause a future signup (does not revoke sessions or delete existing accounts):
-- UPDATE public.cardfolio_beta_invites SET enabled=false WHERE slot=1;
-- Re-enable:
-- UPDATE public.cardfolio_beta_invites SET enabled=true WHERE slot=1;
-- For a privacy deletion request, review and remove the invite record after confirming no reuse is intended:
-- DELETE FROM public.cardfolio_beta_invites WHERE slot=1;
SELECT i.slot,i.enabled,EXISTS(SELECT 1 FROM auth.users u WHERE lower(btrim(u.email))=i.email) AS account_exists
FROM public.cardfolio_beta_invites i ORDER BY i.slot;
SELECT count(*) AS occupied_slots,count(*) FILTER(WHERE enabled) AS enabled_slots,10-count(*) AS free_slots FROM public.cardfolio_beta_invites;
