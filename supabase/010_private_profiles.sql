-- V9.0.8: private account presentation data. No modifications to libraries or Storage.
begin;
create table if not exists public.cardfolio_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(btrim(display_name)) >= 1 and char_length(display_name) <= 80),
 avatar_mode text not null default 'initials' check (avatar_mode in ('initials','google','custom')),
 avatar_data text,
 constraint cardfolio_profile_avatar check (
  (avatar_mode in ('initials','google') and avatar_data is null) or
  (avatar_mode = 'custom' and avatar_data is not null and char_length(avatar_data) <= 100000 and avatar_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')
 )
);
alter table public.cardfolio_profiles enable row level security;
revoke all on public.cardfolio_profiles from public, anon, authenticated;
grant select, insert, update on public.cardfolio_profiles to authenticated;
drop policy if exists cardfolio_profile_access on public.cardfolio_profiles;
create policy cardfolio_profile_access on public.cardfolio_profiles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists cardfolio_profile_boundary on public.cardfolio_profiles;
create policy cardfolio_profile_boundary on public.cardfolio_profiles as restrictive for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists cardfolio_profile_anon_block on public.cardfolio_profiles;
create policy cardfolio_profile_anon_block on public.cardfolio_profiles as restrictive for all to anon using (false) with check (false);
commit;
