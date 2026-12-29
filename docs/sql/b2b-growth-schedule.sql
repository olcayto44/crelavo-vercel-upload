-- Staged read-only plan; no reservations, sends, activation, or cron registration.
begin;
create or replace function public.b2b_growth_schedule_windows(p_now timestamptz)
returns table(market text,zone text,local_time timestamp,window_open boolean,next_open timestamptz)
language sql stable security invoker set search_path='' as $$
 select m.market,z.zone,t.local_time,
 t.local_time::time>=time '09:00' and t.local_time::time<time '17:00',
 ((case when t.local_time::time>=time '17:00' then t.local_time::date+1 else t.local_time::date end)+time '09:00') at time zone z.zone
 from (values ('TR'),('US'),('GB'),('DE'),('AE'),('QA'),('SG'),('CA')) m(market)
 cross join lateral (select public.b2b_space_market_zone(m.market) zone) z
 cross join lateral (select p_now at time zone z.zone local_time) t
 where p_now is not null
$$;
create or replace function public.b2b_growth_schedule_snapshot()
returns table(market text,zone text,local_time timestamp,window_open boolean,next_open timestamptz,business_candidates bigint,space_candidates bigint)
language sql stable security invoker set search_path='' as $$
 select w.market,w.zone,w.local_time,w.window_open,w.next_open,
 case when public.b2b_growth_worker_remaining('business')>0 then (
 select count(distinct q.email) from public.b2b_email_queue q
 join public.b2b_email_eligible(now()) e on e.job=q.id
 join public.b2b_email_consent c on c.email=q.email
 join public.b2b_sales_companies s on s.company_key=c.company_key
 where s.country=w.market and q.state='pending' and q.send_day is null
 and not exists(select 1 from public.b2b_growth_day_recipient r where r.send_day=(now() at time zone 'Europe/Istanbul')::date and r.email=q.email)
 ) else 0 end,
 case when public.b2b_growth_worker_remaining('space')>0 and public.b2b_space_dispatch_ready() then (
 select count(distinct q.email) from public.b2b_space_campaign_queue q
 join public.b2b_space_consent_status c on c.email=q.email
 join public.b2b_space_companies s on s.company_key=c.company_key
 where q.market=w.market and q.state='staged' and c.status='recorded' and c.confirmed_at<=q.approved_at and s.country=q.market
 and public.b2b_space_window(q.market,q.approved_at)
 and not exists(select 1 from public.b2b_growth_day_recipient r where r.send_day=(now() at time zone 'Europe/Istanbul')::date and r.email=q.email)
 ) else 0 end
 from public.b2b_growth_schedule_windows(now()) w
 order by w.market
$$;
revoke all on function public.b2b_growth_schedule_windows(timestamptz),public.b2b_growth_schedule_snapshot() from public,anon,authenticated;
grant execute on function public.b2b_growth_schedule_windows(timestamptz),public.b2b_growth_schedule_snapshot() to service_role;
commit;
