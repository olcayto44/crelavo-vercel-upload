-- Staged only; install after b2b-shared-campaign-capacity.sql. No activation or cron.
begin;
alter table public.b2b_space_email_consent add column if not exists unsubscribe_token uuid not null default gen_random_uuid();
create unique index if not exists b2b_space_unsubscribe_token_idx on public.b2b_space_email_consent(unsubscribe_token);
alter table public.b2b_space_campaign_queue add column if not exists provider_id uuid;
alter table public.b2b_space_campaign_queue add column if not exists accepted_at timestamptz;
create unique index if not exists b2b_space_provider_id_idx on public.b2b_space_campaign_queue(provider_id) where provider_id is not null;
grant update(provider_id,accepted_at) on public.b2b_space_campaign_queue to service_role;
create table if not exists public.b2b_space_dispatch_settings(
 singleton boolean primary key default true check(singleton), enabled boolean not null default false
);
insert into public.b2b_space_dispatch_settings values(true,false) on conflict do nothing;
alter table public.b2b_space_dispatch_settings enable row level security;
revoke all on public.b2b_space_dispatch_settings from public,anon,authenticated,service_role;
grant select on public.b2b_space_dispatch_settings to service_role;

create or replace function public.b2b_space_dispatch_ready()
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.b2b_space_dispatch_settings d cross join public.b2b_growth_capacity_policy p
 where d.singleton and d.enabled and p.singleton and p.space_limit>0 and p.provider_daily_limit is not null
 and p.transactional_reserve>0 and p.verified_at between now()-interval '7 days' and now())
$$;
create or replace function public.b2b_space_window(p_market text,p_approved timestamptz)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(local_now::time>=time '09:00' and local_now::time<time '17:00'
 and p_approved<=now() and (p_approved at time zone zone)::date<local_now::date,false)
 from (select case p_market when 'TR' then 'Europe/Istanbul' when 'US' then 'America/New_York'
 when 'GB' then 'Europe/London' when 'DE' then 'Europe/Berlin' when 'AE' then 'Asia/Dubai'
 when 'QA' then 'Asia/Qatar' when 'SG' then 'Asia/Singapore' when 'CA' then 'America/Toronto' end as zone) z
 cross join lateral (select now() at time zone z.zone as local_now) t
$$;
create or replace function public.claim_b2b_space_email()
returns table(job uuid) language plpgsql security invoker set search_path='' as $$
declare chosen uuid; today date:=(now() at time zone 'Europe/Istanbul')::date;
begin
 perform pg_advisory_xact_lock(hashtext('crelavo-b2b-email'));
 if not public.b2b_space_dispatch_ready() then return; end if;
 if not exists(select 1 from public.b2b_growth_capacity_policy p left join public.b2b_growth_day_usage u on u.send_day=today
 where p.singleton and coalesce(u.space_used,0)<p.space_limit
 and coalesce(u.business_used,0)+coalesce(u.space_used,0)<least(2000,p.business_limit+p.space_limit,p.provider_daily_limit-p.transactional_reserve)) then return; end if;
 select q.id into chosen from public.b2b_space_campaign_queue q
 join public.b2b_space_consent_status c on c.email=q.email
 join public.b2b_space_companies s on s.company_key=c.company_key
 where q.state='staged' and c.status='recorded' and c.confirmed_at<=q.approved_at and s.country=q.market
 and public.b2b_space_window(q.market,q.approved_at)
 and not exists(select 1 from public.b2b_growth_day_recipient r where r.send_day=today and r.email=q.email)
 order by q.approved_at,q.id limit 1 for update of q skip locked;
 if chosen is null then return; end if;
 update public.b2b_space_campaign_queue set state='reserved',send_day=today where id=chosen;
 return query select chosen;
end;
$$;
create or replace function public.read_b2b_space_email(job_id uuid)
returns table(recipient text,mail_subject text,mail_body text,token uuid)
language sql stable security invoker set search_path='' as $$
 select q.email,q.subject,q.body,raw.unsubscribe_token
 from public.b2b_space_campaign_queue q join public.b2b_space_consent_status c on c.email=q.email
 join public.b2b_space_email_consent raw on raw.email=q.email
 join public.b2b_space_companies s on s.company_key=c.company_key
 where q.id=job_id and q.state='reserved' and q.send_day=(now() at time zone 'Europe/Istanbul')::date
 and c.status='recorded' and c.confirmed_at<=q.approved_at and s.country=q.market
 and public.b2b_space_dispatch_ready() and public.b2b_space_window(q.market,q.approved_at)
$$;
create or replace function public.unsubscribe_b2b_space(p_token uuid)
returns void language sql security invoker set search_path='' as $$
 update public.b2b_space_email_consent set revoked_at=now() where unsubscribe_token=p_token and revoked_at is null
$$;
revoke all on function public.b2b_space_dispatch_ready(),public.b2b_space_window(text,timestamptz),public.claim_b2b_space_email(),public.read_b2b_space_email(uuid),public.unsubscribe_b2b_space(uuid) from public,anon,authenticated;
grant execute on function public.b2b_space_dispatch_ready(),public.b2b_space_window(text,timestamptz),public.claim_b2b_space_email(),public.read_b2b_space_email(uuid),public.unsubscribe_b2b_space(uuid) to service_role;
commit;
