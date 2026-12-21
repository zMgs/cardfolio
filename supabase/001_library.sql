-- V9.0.1: execute once in a new Supabase project using SQL Editor.
begin;
create table public.cardfolio_libraries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  library jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint library_shape check (
    jsonb_typeof(library) = 'object' and
    library ? 'version' and library->'version' = '1'::jsonb and
    library ? 'binders' and
    case when jsonb_typeof(library->'binders') = 'array'
      then jsonb_array_length(library->'binders') between 1 and 50 else false end
  )
);
alter table public.cardfolio_libraries enable row level security;
revoke all on public.cardfolio_libraries from public, anon, authenticated;
grant select, insert, update, delete on public.cardfolio_libraries to authenticated;
create policy library_read on public.cardfolio_libraries for select to authenticated using ((select auth.uid()) = user_id);
create policy library_insert on public.cardfolio_libraries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy library_update on public.cardfolio_libraries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy library_delete on public.cardfolio_libraries for delete to authenticated using ((select auth.uid()) = user_id);
create function public.cardfolio_library_revision() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.revision := 1;
  else new.revision := old.revision + 1; end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger cardfolio_library_revision before insert or update on public.cardfolio_libraries for each row execute function public.cardfolio_library_revision();
commit;
