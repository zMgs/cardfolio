-- Read-only configuration audit; actual cross-account behavior requires separate testing.
select 'RLS enabled' as check_name, relrowsecurity as ok from pg_class where oid='public.cardfolio_profiles'::regclass
union all select 'anonymous no access',not has_table_privilege('anon','public.cardfolio_profiles','SELECT,INSERT,UPDATE,DELETE')
union all select 'authenticated select/insert/update',has_table_privilege('authenticated','public.cardfolio_profiles','SELECT') and has_table_privilege('authenticated','public.cardfolio_profiles','INSERT') and has_table_privilege('authenticated','public.cardfolio_profiles','UPDATE')
union all select 'authenticated no delete',not has_table_privilege('authenticated','public.cardfolio_profiles','DELETE')
union all select 'owner policies present',(select count(*)=2 from pg_policies where schemaname='public' and tablename='cardfolio_profiles' and policyname in ('cardfolio_profile_access','cardfolio_profile_boundary'))
union all select 'restrictive owner boundary',exists(select 1 from pg_policies where schemaname='public' and tablename='cardfolio_profiles' and policyname='cardfolio_profile_boundary' and permissive='RESTRICTIVE');
