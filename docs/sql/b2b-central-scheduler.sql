-- Staged only. Apply after growth worker capacity and schedule SQL.
-- Separate owner-controlled gate; no production activation or sends.
begin;
create table if not exists public.b2b_central_scheduler_settings(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 lease_token uuid,
 lease_until timestamptz,
 check ((lease_token is null)=(lease_until is null))
);
insert into public.b2b_central_scheduler_settings(singleton,enabled) values(true,false) on conflict do nothing;
alter table public.b2b_central_scheduler_settings enable row level security;
revoke all on public.b2b_central_scheduler_settings from public,anon,authenticated,service_role;
grant select,update(lease_token,lease_until) on public.b2b_central_scheduler_settings to service_role;
create or replace function public.b2b_central_scheduler_acquire(p_token uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_token is null or not public.b2b_growth_worker_ready() then return false; end if;
 update public.b2b_central_scheduler_settings
 set lease_token=p_token,lease_until=clock_timestamp()+interval '4 minutes'
 where singleton and enabled and (lease_until is null or lease_until<=clock_timestamp());
 return found;
end;
$$;
create or replace function public.b2b_central_scheduler_lease_valid(p_token uuid)
returns boolean language sql volatile security invoker set search_path='' as $$
 select exists(select 1 from public.b2b_central_scheduler_settings
 where singleton and enabled and lease_token=p_token and lease_until>clock_timestamp())
 and public.b2b_growth_worker_ready()
$$;
create or replace function public.b2b_central_scheduler_release(p_token uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.b2b_central_scheduler_settings set lease_token=null,lease_until=null
 where singleton and lease_token=p_token;
 return found;
end;
$$;
revoke all on function public.b2b_central_scheduler_acquire(uuid),public.b2b_central_scheduler_lease_valid(uuid),public.b2b_central_scheduler_release(uuid) from public,anon,authenticated;
grant execute on function public.b2b_central_scheduler_acquire(uuid),public.b2b_central_scheduler_lease_valid(uuid),public.b2b_central_scheduler_release(uuid) to service_role;
commit;
