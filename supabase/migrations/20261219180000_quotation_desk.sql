create table public.kc_workspaces (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  desk jsonb not null check (jsonb_typeof(desk) = 'object'),
  updated_at timestamptz not null default now()
);
create table public.kc_quotes (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  number integer not null check (number > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (owner, number)
);

alter table public.kc_workspaces enable row level security;
alter table public.kc_quotes enable row level security;
revoke all on public.kc_workspaces, public.kc_quotes from public, anon, authenticated;
grant select, insert, update on public.kc_workspaces, public.kc_quotes to authenticated;
create policy own_workspace on public.kc_workspaces for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own_quotes on public.kc_quotes for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- Serialize a user's writes. A stale device must explicitly reconcile its copy.
create function public.kc_commit(expected bigint, payload jsonb, changed_quotes jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare next_revision bigint;
begin
  if expected = 0 then
    insert into public.kc_workspaces (revision, desk) values (1, payload)
      on conflict (owner) do nothing returning revision into next_revision;
  else
    update public.kc_workspaces set revision = revision + 1, desk = payload, updated_at = now()
      where owner = auth.uid() and revision = expected returning revision into next_revision;
  end if;
  if next_revision is null then raise exception 'KC_CONFLICT'; end if;
  insert into public.kc_quotes(number, snapshot)
    select (q->'draft'->>'number')::integer, q from jsonb_array_elements(changed_quotes) as q
    on conflict (owner, number) do update set snapshot = excluded.snapshot, updated_at = now();
  return next_revision;
end $$;
revoke all on function public.kc_commit(bigint,jsonb,jsonb) from public, anon;
grant execute on function public.kc_commit(bigint,jsonb,jsonb) to authenticated;
