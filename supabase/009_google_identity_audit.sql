-- Optional read-only diagnostic, run in the SQL Editor before and after OAuth tests.
-- No emails, tokens or collection content are returned. Compare UUID privately.
select u.id as user_id,
       u.email_confirmed_at is not null as email_confirmed,
       exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='email') as email_identity,
       exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='google') as google_identity,
       exists(select 1 from public.cardfolio_libraries l where l.user_id=u.id) as has_library
from auth.users u
order by u.created_at,u.id;
