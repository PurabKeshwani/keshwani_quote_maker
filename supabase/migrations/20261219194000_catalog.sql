-- Only the public quote projection is readable with the browser key.
create table public.kc_categories (id text primary key, value jsonb not null);
create table public.kc_inventory (id text primary key, value jsonb not null);
create table public.kc_builds (id text primary key, value jsonb not null);
create table public.kc_catalog_version (singleton boolean primary key check(singleton), revision bigint not null);
insert into public.kc_catalog_version values(true,1);
create table public.kc_limits (bucket text primary key, hits int not null, expires timestamptz not null);
create table public.kc_sessions (token uuid primary key default gen_random_uuid(), expires timestamptz not null default now()+interval '2 hours');

alter table public.kc_categories enable row level security;
alter table public.kc_inventory enable row level security;
alter table public.kc_builds enable row level security;
alter table public.kc_catalog_version enable row level security;
alter table public.kc_limits enable row level security;
alter table public.kc_sessions enable row level security;
revoke all on public.kc_categories,public.kc_inventory,public.kc_builds,public.kc_catalog_version,public.kc_limits,public.kc_sessions from public,anon,authenticated;
grant select,insert,update,delete on public.kc_categories,public.kc_inventory,public.kc_builds,public.kc_catalog_version,public.kc_limits,public.kc_sessions to service_role;

create function public.kc_shop(known bigint default 0) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when known = revision then null else jsonb_build_object(
 'revision',revision,
 'builds',coalesce((select jsonb_agg(value order by id) from public.kc_builds),'[]'),
 'inventory',coalesce((select jsonb_agg(value - 'stock' - 'details' - 'legacy' order by id) from public.kc_inventory),'[]'),
 'categories',coalesce((select jsonb_agg(value order by id) from public.kc_categories),'[]')) end from public.kc_catalog_version
$$;
revoke all on function public.kc_shop(bigint) from public;
grant execute on function public.kc_shop(bigint) to anon,authenticated,service_role;

create function public.kc_full_catalog() returns jsonb
language sql stable security invoker set search_path='' as $$
 select public.kc_shop() || jsonb_build_object('inventory',coalesce((select jsonb_agg(value order by id) from public.kc_inventory),'[]'))
$$;
-- Only accept changes that the manager service has validated.
create function public.kc_edit_catalog(expected bigint, writes jsonb, removal jsonb)
returns bigint language plpgsql security invoker set search_path='' as $$
declare next_version bigint;
begin
 update public.kc_catalog_version set revision=revision+1 where revision=expected returning revision into next_version;
 if not found then raise exception 'CATALOG_CONFLICT'; end if;
 insert into public.kc_inventory select v->>'id',v from jsonb_array_elements(writes->'inventory') v
 on conflict(id) do update set value=excluded.value;
 insert into public.kc_builds select v->>'id',v from jsonb_array_elements(writes->'builds') v
 on conflict(id) do update set value=excluded.value;
 insert into public.kc_categories select v->>'id',v from jsonb_array_elements(writes->'categories') v
 on conflict(id) do update set value=excluded.value;
 case removal->>'kind'
 when 'inventory' then delete from public.kc_inventory where id=removal->>'id';
 when 'builds' then delete from public.kc_builds where id=removal->>'id';
 when 'categories' then delete from public.kc_categories where id=removal->>'id';
 else null;
 end case;
 return next_version;
end $$;

create function public.kc_take(scope text, capacity int, seconds int)
returns boolean language plpgsql security invoker set search_path='' as $$
declare total int;
begin
 delete from public.kc_limits where expires<=now();
 delete from public.kc_sessions where expires<=now();
 insert into public.kc_limits as l values(scope,1,now()+make_interval(secs=>seconds))
 on conflict(bucket) do update set hits=l.hits+1 returning hits into total;
 return total<=capacity;
end $$;
revoke all on function public.kc_full_catalog(),public.kc_edit_catalog(bigint,jsonb,jsonb),public.kc_take(text,int,int) from public,anon,authenticated;
grant execute on function public.kc_full_catalog(),public.kc_edit_catalog(bigint,jsonb,jsonb),public.kc_take(text,int,int) to service_role;
