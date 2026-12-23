-- V9.0.9: allow version 2; prevent older clients overwriting a v2 collection.
-- Run before deployment. Does not modify existing rows or change access policies.
begin;
alter table public.cardfolio_libraries drop constraint library_shape;
alter table public.cardfolio_libraries add constraint library_shape check (
  jsonb_typeof(library)='object' and library ? 'version'
  and library->'version' in ('1'::jsonb,'2'::jsonb)
  and library ? 'binders' and case when jsonb_typeof(library->'binders')='array'
    then jsonb_array_length(library->'binders') between 1 and 50 else false end
);
create or replace function public.cardfolio_prevent_layout_downgrade() returns trigger
language plpgsql set search_path='' as $$
declare b jsonb; n integer; slot_count integer;
begin
  if TG_OP = 'UPDATE' and old.library->'version'='2'::jsonb and new.library->'version' is distinct from '2'::jsonb then
    raise exception 'Atualize o Cardfolio antes de salvar esta coleção.' using errcode='23514';
  end if;
  if new.library->'version'='2'::jsonb then
    for b in select value from jsonb_array_elements(new.library->'binders') loop
      if b->'gridSize' is null or b->'gridSize' not in ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb) or jsonb_typeof(b->'slots') is distinct from 'array' then
        raise exception 'Formato de fichário inválido.' using errcode='23514';
      end if;
      n:=(b->>'gridSize')::integer;
      slot_count:=jsonb_array_length(b->'slots');
      if slot_count < n*n or slot_count > 3600 or mod(slot_count,n*n)<>0 then
        raise exception 'Quantidade de espaços inválida.' using errcode='23514';
      end if;
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists cardfolio_prevent_layout_downgrade on public.cardfolio_libraries;
create trigger cardfolio_prevent_layout_downgrade before insert or update of library on public.cardfolio_libraries
for each row execute function public.cardfolio_prevent_layout_downgrade();
commit;
