-- Run only as the project administrator. No fixtures survive the transaction.
begin;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id) values(auth.uid());
set local role authenticated;
do $$
begin
 if public.kc_commit(0,'{"seq":2}', '[{"draft":{"number":1}}]') <> 1 then raise exception 'insert failed'; end if;
 if public.kc_commit(1,'{"seq":3}', '[{"draft":{"number":2}}]') <> 2 then raise exception 'update failed'; end if;
 if (select count(*) from public.kc_quotes) <> 2 then raise exception 'history lost'; end if;
 begin
 perform public.kc_commit(1,'{}','[]');
 raise exception 'stale write accepted';
 exception when raise_exception then
 if sqlerrm <> 'KC_CONFLICT' then raise; end if;
 end;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 if exists(select from public.kc_workspaces) or exists(select from public.kc_quotes) then raise exception 'owner isolation failed'; end if;
 if has_table_privilege('anon','public.kc_workspaces','SELECT') or has_table_privilege('anon','public.kc_quotes','INSERT') then raise exception 'unexpected privilege'; end if;
end $$;
select 'owner read/write, stale write rejection, cross-user and anon isolation passed' as result;
rollback;
