-- Staged only; apply after shared capacity, Space dispatch and delivery SQL.
-- No replacement of live Business reminder/eligibility functions, no activation.
begin;
create table if not exists public.b2b_growth_worker_settings(
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into public.b2b_growth_worker_settings values(true,false) on conflict do nothing;
alter table public.b2b_growth_worker_settings enable row level security;
revoke all on public.b2b_growth_worker_settings from public,anon,authenticated,service_role;
grant select on public.b2b_growth_worker_settings to service_role;
create or replace function public.b2b_growth_worker_ready()
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.b2b_growth_worker_settings w cross join public.b2b_growth_capacity_policy p
 where w.singleton and w.enabled and p.singleton and p.provider_daily_limit is not null
 and p.transactional_reserve>0 and p.verified_at between now()-interval '7 days' and now()
 and p.business_limit+p.space_limit<=p.provider_daily_limit-p.transactional_reserve)
$$;
create or replace function public.b2b_growth_worker_remaining(p_category text)
returns integer language sql stable security invoker set search_path='' as $$
 select coalesce((select greatest(0,least(
 case p_category when 'business' then p.business_limit-coalesce(u.business_used,0)
 when 'space' then p.space_limit-coalesce(u.space_used,0) else 0 end,
 least(2000,p.business_limit+p.space_limit,p.provider_daily_limit-p.transactional_reserve)
 -coalesce(u.business_used,0)-coalesce(u.space_used,0)))::integer
 from public.b2b_growth_capacity_policy p
 left join public.b2b_growth_day_usage u on u.send_day=(now() at time zone 'Europe/Istanbul')::date
 where p.singleton and public.b2b_growth_worker_ready()
 -- A mismatch indicates an incomplete migration or ledger; do not proceed.
 and coalesce(u.business_used,0)=(select count(*) from public.b2b_email_queue where send_day=(now() at time zone 'Europe/Istanbul')::date)
 and coalesce(u.space_used,0)=(select count(*) from public.b2b_space_campaign_queue where send_day=(now() at time zone 'Europe/Istanbul')::date)
 and coalesce(u.business_used,0)+coalesce(u.space_used,0)=(select count(*) from public.b2b_growth_day_recipient where send_day=(now() at time zone 'Europe/Istanbul')::date)),0)
$$;
create or replace function public.claim_b2b_growth_business(p_limit integer)
returns table(job uuid) language plpgsql security invoker set search_path='' as $$
declare today date:=(now() at time zone 'Europe/Istanbul')::date; remaining integer;
begin
 if p_limit is null or p_limit not between 1 and 10 then raise exception 'invalid batch size'; end if;
 perform pg_advisory_xact_lock(hashtext('crelavo-b2b-email'));
 remaining:=public.b2b_growth_worker_remaining('business');
 if remaining<=0 then return; end if;
 return query
 with candidates as (
 select distinct on(q.email) q.id,q.approved_at
 from public.b2b_email_queue q join public.b2b_email_eligible(now()) e on e.job=q.id
 where q.state='pending' and q.send_day is null
 and not exists(select 1 from public.b2b_growth_day_recipient r where r.send_day=today and r.email=q.email)
 order by q.email,q.approved_at,q.id
 ), batch as (select id from candidates order by approved_at,id limit least(p_limit,remaining))
 update public.b2b_email_queue q set state='reserved',send_day=today from batch
 where q.id=batch.id and q.state='pending' returning q.id;
end;
$$;
-- Still claim one Space job at a time; the bounded worker can request another only after completion.
create or replace function public.claim_b2b_growth_space()
returns table(job uuid) language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtext('crelavo-b2b-email'));
 if public.b2b_growth_worker_remaining('space')<=0 then return; end if;
 return query select c.job from public.claim_b2b_space_email() c;
end;
$$;
revoke all on function public.b2b_growth_worker_ready(),public.b2b_growth_worker_remaining(text),public.claim_b2b_growth_business(integer),public.claim_b2b_growth_space() from public,anon,authenticated;
grant execute on function public.b2b_growth_worker_ready(),public.b2b_growth_worker_remaining(text),public.claim_b2b_growth_business(integer),public.claim_b2b_growth_space() to service_role;
commit;
