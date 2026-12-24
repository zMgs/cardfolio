-- Run once privately in SQL Editor. Copy result directly to Vercel Sensitive Production variable.
-- Re-running rotates the scoped token and invalidates earlier deployments using it.
-- Do NOT send the result in chat or commit it to GitHub.
WITH secret AS MATERIALIZED (
 SELECT 'cfb_'||replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','') AS token
), saved AS (
 UPDATE public.cardfolio_catalog_budget_control SET token_hash=sha256(convert_to(secret.token,'UTF8'))
 FROM secret WHERE singleton RETURNING singleton
)
SELECT secret.token AS "CARDFOLIO_CATALOG_BUDGET_TOKEN" FROM secret,saved;
