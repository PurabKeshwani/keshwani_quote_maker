-- Standalone quotation rows already contain description, rate and quantity.
-- Serialize with manager saves. Abort before dropping anything if a build
-- relies on an unresolved row, or its build category would disappear.
begin;
lock table public.kc_catalog_version, public.kc_builds, public.kc_categories in share row exclusive mode;
do $$
begin
  if exists (
    select 1 from public.kc_builds b
    where jsonb_typeof(b.value->'items') is distinct from 'array'
       or jsonb_array_length(b.value->'items') = 0
       or exists (
         select 1 from jsonb_array_elements(b.value->'items') row_data
         where jsonb_typeof(row_data) <> 'array' or jsonb_array_length(row_data) <> 3
            or jsonb_typeof(row_data->0) <> 'string'
            or jsonb_typeof(row_data->1) not in ('number','null')
            or jsonb_typeof(row_data->2) <> 'number'
       )
       or not exists (
         select 1 from public.kc_categories c
         where c.value->>'scope' = 'build' and c.value->>'name' = b.value->>'group'
       )
  ) then
    raise exception 'Check incomplete build data before removing inventory';
  end if;
end $$;

update public.kc_builds set value = value - 'partIds' - 'icon' - 'badge' - 'tone';
delete from public.kc_categories where value->>'scope' = 'part';
update public.kc_categories set value = value - 'icon';
alter table public.kc_categories add constraint kc_categories_build_only
  check ((value->>'scope') is not distinct from 'build');
alter table public.kc_builds add constraint kc_builds_standalone
  check (not (value ? 'partIds'));

create or replace function public.kc_shop(known bigint default 0) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when known = revision then null else jsonb_build_object(
   'revision', revision,
   'builds', coalesce((select jsonb_agg(value order by id) from public.kc_builds),'[]'),
   'categories', coalesce((select jsonb_agg(value order by id) from public.kc_categories),'[]')
 ) end from public.kc_catalog_version
$$;

create or replace function public.kc_edit_catalog(expected bigint, writes jsonb, removal jsonb)
returns bigint language plpgsql security invoker set search_path='' as $$
declare next_version bigint;
begin
 if (writes - 'builds' - 'categories') <> '{}'::jsonb
    or removal->>'kind' not in ('builds','categories') then
   raise exception 'Unsupported build change';
 end if;
 update public.kc_catalog_version set revision=revision+1 where revision=expected returning revision into next_version;
 if not found then raise exception 'CATALOG_CONFLICT'; end if;
 insert into public.kc_builds select v->>'id',v from jsonb_array_elements(writes->'builds') v
 on conflict(id) do update set value=excluded.value;
 insert into public.kc_categories select v->>'id',v from jsonb_array_elements(writes->'categories') v
 on conflict(id) do update set value=excluded.value;
 case removal->>'kind'
 when 'builds' then delete from public.kc_builds where id=removal->>'id';
 when 'categories' then delete from public.kc_categories where id=removal->>'id';
 else null;
 end case;
 return next_version;
end $$;

drop function public.kc_full_catalog();
drop table public.kc_inventory;
update public.kc_catalog_version set revision = revision + 1;
commit;
