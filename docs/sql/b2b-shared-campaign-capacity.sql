-- Staged deployment SQL, not installed by build. Apply only after review of the live
-- Business queue, Space research/consent SQL, and provider/transactional capacity.
-- No cron, provider calls, or dispatch. Existing Business claim function remains 500/day.
begin;
create table if not exists public.b2b_growth_capacity_policy (
 singleton boolean primary key default true check(singleton),
 business_limit integer not null default 500 check(business_limit between 0 and 1000),
 space_limit integer not null default 0 check(space_limit between 0 and 1000),
 provider_daily_limit integer check(provider_daily_limit>0),
 transactional_reserve integer not null default 0 check(transactional_reserve>=0),
 verified_at timestamptz,
 check((business_limit<=500 and space_limit=0) or
 (provider_daily_limit is not null and transactional_reserve>0 and verified_at is not null and
 business_limit+space_limit<=provider_daily_limit-transactional_reserve))
);
insert into public.b2b_growth_capacity_policy(singleton) values(true) on conflict do nothing;
create table if not exists public.b2b_space_campaign_queue (
 id uuid primary key default gen_random_uuid(),
 campaign text not null check(char_length(campaign) between 1 and 100),
 email text not null references public.b2b_space_email_consent(email),
 market text not null check(market in ('TR','US','GB','DE','AE','QA','SG','CA')),
 subject text not null check(char_length(trim(subject)) between 1 and 200 and subject !~ E'[\\r\\n]'),
 body text not null check(char_length(trim(body)) between 1 and 20000),
 approved_at timestamptz not null default now(),
 state text not null default 'staged' check(state in ('staged','reserved','accepted','failed','blocked','cancelled')),
 send_day date,
 unique(campaign,email),unique(send_day,email),
 check((state in ('staged','cancelled') and send_day is null) or (state in ('reserved','accepted','failed','blocked') and send_day is not null))
);
create index if not exists b2b_space_campaign_state_idx on public.b2b_space_campaign_queue(state,approved_at,id);
create table if not exists public.b2b_growth_day_usage(
 send_day date primary key,
 business_used integer not null default 0 check(business_used>=0),
 space_used integer not null default 0 check(space_used>=0)
);
create table if not exists public.b2b_growth_day_recipient(
 send_day date not null,
 email text not null,
 category text not null check(category in ('business','space')),
 job uuid not null,
 primary key(send_day,email),
 unique(category,job)
);
alter table public.b2b_growth_capacity_policy enable row level security;
alter table public.b2b_space_campaign_queue enable row level security;
alter table public.b2b_growth_day_usage enable row level security;
alter table public.b2b_growth_day_recipient enable row level security;
revoke all on public.b2b_growth_capacity_policy,public.b2b_space_campaign_queue,public.b2b_growth_day_usage,public.b2b_growth_day_recipient from public,anon,authenticated,service_role;
grant select on public.b2b_growth_capacity_policy to service_role;
grant select,insert on public.b2b_space_campaign_queue to service_role;
grant update(state,send_day) on public.b2b_space_campaign_queue to service_role;
grant select,insert,update on public.b2b_growth_day_usage to service_role;
grant select,insert on public.b2b_growth_day_recipient to service_role;

-- Stage only explicitly reviewed addresses, with all-or-nothing validation.
-- No automatic selection of researched addresses, no sending or schedule mutation.
create or replace function public.stage_b2b_space_campaign(p_campaign text,p_market text,p_addresses text[],p_subject text,p_body text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer; accepted integer;
begin
 n:=cardinality(p_addresses);
 if n is null or n not between 1 and 100 or p_campaign is null or char_length(p_campaign) not between 1 and 100
 or p_subject is null or p_body is null or (select count(distinct a) from unnest(p_addresses) as a)<>n
 then raise exception 'invalid campaign'; end if;
 insert into public.b2b_space_campaign_queue(campaign,email,market,subject,body)
 select p_campaign,c.email,s.country,p_subject,p_body
 from public.b2b_space_consent_status c join public.b2b_space_companies s using(company_key)
 where c.email=any(p_addresses) and c.status='recorded' and c.confirmed_at<=now() and s.country=p_market;
 get diagnostics accepted=row_count;
 if accepted<>n then raise exception 'not all addresses have matching active Space consent'; end if;
 return accepted;
end;
$$;
create or replace function public.cancel_b2b_space_campaign(p_campaign text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 update public.b2b_space_campaign_queue set state='cancelled' where campaign=p_campaign and state='staged';
 get diagnostics n=row_count;
 return n;
end;
$$;
revoke all on function public.stage_b2b_space_campaign(text,text,text[],text,text),public.cancel_b2b_space_campaign(text) from public,anon,authenticated;
grant execute on function public.stage_b2b_space_campaign(text,text,text[],text,text),public.cancel_b2b_space_campaign(text) to service_role;

-- Preserve reservations already made today. Lock tables during one-time installation.
lock table public.b2b_email_queue,public.b2b_space_campaign_queue in share row exclusive mode;
insert into public.b2b_growth_day_recipient(send_day,email,category,job)
 select send_day,email,'business',id from public.b2b_email_queue where send_day=(now() at time zone 'Europe/Istanbul')::date
 on conflict do nothing;
insert into public.b2b_growth_day_recipient(send_day,email,category,job)
 select send_day,email,'space',id from public.b2b_space_campaign_queue where send_day=(now() at time zone 'Europe/Istanbul')::date
 on conflict do nothing;
insert into public.b2b_growth_day_usage(send_day,business_used,space_used)
 select send_day,count(*) filter(where category='business'),count(*) filter(where category='space')
 from public.b2b_growth_day_recipient group by send_day on conflict(send_day) do nothing;

-- Shared immutable recipient/day reservation, atomic counters.
-- Every failed/blocked/ambiguous reservation remains counted. No release on send errors.
create or replace function public.guard_b2b_growth_reservation()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
 cat text; b integer; s integer; cap integer; policy public.b2b_growth_capacity_policy%rowtype;
begin
 if TG_OP='UPDATE' and old.send_day is not null then
  if new.send_day is distinct from old.send_day or new.email is distinct from old.email then raise exception 'reservation immutable'; end if;
  return new;
 end if;
 if new.send_day is null then return new; end if;
 if new.send_day<>(now() at time zone 'Europe/Istanbul')::date or new.state<>'reserved' then raise exception 'invalid reservation'; end if;
 cat:=case TG_TABLE_NAME when 'b2b_email_queue' then 'business' when 'b2b_space_campaign_queue' then 'space' else null end;
 if cat is null then raise exception 'invalid category'; end if;
 perform pg_advisory_xact_lock(hashtext('crelavo-b2b-email'));
 select * into policy from public.b2b_growth_capacity_policy where singleton;
 if not found then raise exception 'capacity policy unavailable'; end if;
 b:=least(policy.business_limit,500);s:=0;cap:=b;
 if policy.verified_at is not null and policy.verified_at<=now() and policy.verified_at>=now()-interval '7 days'
 and policy.provider_daily_limit is not null and policy.transactional_reserve>0 then
  b:=policy.business_limit;s:=policy.space_limit;cap:=least(2000,policy.provider_daily_limit-policy.transactional_reserve,b+s);
 end if;
 if cat='space' and not exists(select 1 from public.b2b_space_consent_status c where c.email=new.email and c.status='recorded' and c.confirmed_at<=new.approved_at) then
  raise exception 'Space consent unavailable'; end if;
 insert into public.b2b_growth_day_recipient(send_day,email,category,job) values(new.send_day,new.email,cat,new.id);
 insert into public.b2b_growth_day_usage(send_day) values(new.send_day) on conflict do nothing;
 update public.b2b_growth_day_usage
 set business_used=business_used+case when cat='business' then 1 else 0 end,
 space_used=space_used+case when cat='space' then 1 else 0 end
 where send_day=new.send_day and business_used+space_used<cap
 and (case when cat='business' then business_used<b else space_used<s end);
 if not found then raise exception 'daily capacity exhausted'; end if;
 return new;
end;
$$;
revoke all on function public.guard_b2b_growth_reservation() from public,anon,authenticated;
grant execute on function public.guard_b2b_growth_reservation() to service_role;
drop trigger if exists b2b_growth_business_reservation on public.b2b_email_queue;
create trigger b2b_growth_business_reservation before insert or update of send_day,email on public.b2b_email_queue for each row execute function public.guard_b2b_growth_reservation();
drop trigger if exists b2b_growth_space_reservation on public.b2b_space_campaign_queue;
create trigger b2b_growth_space_reservation before insert or update of send_day,email on public.b2b_space_campaign_queue for each row execute function public.guard_b2b_growth_reservation();

-- A read-only daily view; no recipient addresses returned.
create or replace view public.b2b_growth_capacity_today with (security_invoker=true) as
select (now() at time zone 'Europe/Istanbul')::date as day,
 coalesce(u.business_used,0) as business_used,coalesce(u.space_used,0) as space_used,
 p.business_limit,p.space_limit,p.verified_at
from public.b2b_growth_capacity_policy p
left join public.b2b_growth_day_usage u on u.send_day=(now() at time zone 'Europe/Istanbul')::date where p.singleton;
revoke all on public.b2b_growth_capacity_today from public,anon,authenticated,service_role;
grant select on public.b2b_growth_capacity_today to service_role;
commit;
