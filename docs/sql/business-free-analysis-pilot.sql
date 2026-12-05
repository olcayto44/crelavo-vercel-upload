
-- Test-only free brief analysis admission; no provider call or content storage.
create table public.business_free_analysis_attempts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 utc_day date not null default ((now() at time zone 'UTC')::date),
 created_at timestamptz not null default now(),
 unique(user_id,utc_day)
);
alter table public.business_free_analysis_attempts enable row level security;
revoke all on public.business_free_analysis_attempts from public,anon,authenticated;
grant select,insert on public.business_free_analysis_attempts to service_role;
create function public.business_claim_free_analysis(p_user uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare d date:=(now() at time zone 'UTC')::date; result uuid;
begin
 if p_user is null then raise exception 'invalid_analysis_user';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('business-free-analysis-pilot',0));
 if exists(select 1 from public.business_free_analysis_attempts where user_id=p_user and utc_day=d) then raise exception 'analysis_daily_user_limit';end if;
 if (select count(*) from public.business_free_analysis_attempts where utc_day=d)>=10 then raise exception 'analysis_daily_global_limit';end if;
 if (select count(*) from public.business_free_analysis_attempts)>=20 then raise exception 'analysis_pilot_total_limit';end if;
 insert into public.business_free_analysis_attempts(user_id,utc_day) values(p_user,d) returning id into result;
 return result;
end $$;
revoke all on function public.business_claim_free_analysis(uuid) from public,anon,authenticated;
grant execute on function public.business_claim_free_analysis(uuid) to service_role;
