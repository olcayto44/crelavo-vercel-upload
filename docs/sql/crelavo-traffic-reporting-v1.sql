create table if not exists visitor_sessions (
  anonymous_id text primary key check (char_length(anonymous_id) between 1 and 160),
  user_id uuid references profiles(id) on delete set null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  current_path text not null default '/' check (char_length(current_path) <= 500),
  current_title text not null default '' check (char_length(current_title) <= 200),
  first_touch_path text check (char_length(first_touch_path) <= 500),
  landing_path text check (char_length(landing_path) <= 500),
  referrer text check (char_length(referrer) <= 500),
  utm_source text check (char_length(utm_source) <= 120),
  utm_medium text check (char_length(utm_medium) <= 120),
  utm_campaign text check (char_length(utm_campaign) <= 180),
  utm_term text check (char_length(utm_term) <= 180),
  utm_content text check (char_length(utm_content) <= 180),
  source text check (char_length(source) <= 120),
  country text check (char_length(country) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists analytics_events (
  id uuid primary key default gen_random_uuid(),
  anonymous_id text,
  session_id text,
  user_id uuid references profiles(id) on delete set null,
  event_name text not null check (char_length(event_name) between 1 and 120),
  path text check (char_length(path) <= 500),
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists checkout_intents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  anonymous_id text,
  email text check (char_length(email) <= 180),
  provider text not null check (char_length(provider) <= 80),
  product_id text check (char_length(product_id) <= 160),
  package_id text check (char_length(package_id) <= 160),
  billing_interval text check (char_length(billing_interval) <= 40),
  status text not null default 'started' check (char_length(status) <= 40),
  checkout_url text check (char_length(checkout_url) <= 1000),
  campaign text check (char_length(campaign) <= 180),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  provider_reference text check (char_length(provider_reference) <= 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete set null,
  provider text not null check (char_length(provider) <= 80),
  membership_id text,
  customer_id text,
  plan_id text,
  product_id text,
  billing_interval text check (char_length(billing_interval) <= 40),
  status text not null check (char_length(status) <= 50),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_start_at timestamptz,
  current_period_end_at timestamptz,
  cancel_at timestamptz,
  canceled_at timestamptz,
  last_payment_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, membership_id)
);

create table if not exists payment_transactions (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (char_length(provider) <= 80),
  event_id text,
  payment_id text,
  customer_id text,
  membership_id text,
  plan_id text,
  product_id text,
  user_id uuid references profiles(id) on delete set null,
  amount numeric(12,2),
  currency text check (char_length(currency) <= 12),
  status text not null check (char_length(status) <= 50),
  billing_reason text check (char_length(billing_reason) <= 80),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, payment_id),
  unique(provider, event_id)
);

create index if not exists visitor_sessions_last_seen_idx on visitor_sessions(last_seen_at desc);
create index if not exists visitor_sessions_user_idx on visitor_sessions(user_id);
create index if not exists visitor_sessions_source_idx on visitor_sessions(utm_source, source);
create index if not exists analytics_events_name_time_idx on analytics_events(event_name, occurred_at desc);
create index if not exists analytics_events_user_time_idx on analytics_events(user_id, occurred_at desc);
create index if not exists checkout_intents_started_idx on checkout_intents(started_at desc);
create index if not exists checkout_intents_user_idx on checkout_intents(user_id, started_at desc);
create index if not exists subscriptions_status_idx on subscriptions(status, updated_at desc);
create index if not exists subscriptions_user_idx on subscriptions(user_id);
create index if not exists payment_transactions_status_time_idx on payment_transactions(status, occurred_at desc);
create index if not exists payment_transactions_user_idx on payment_transactions(user_id, occurred_at desc);

alter table visitor_sessions enable row level security;
alter table analytics_events enable row level security;
alter table checkout_intents enable row level security;
alter table subscriptions enable row level security;
alter table payment_transactions enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'visitor_sessions' and policyname = 'visitor sessions own read') then create policy "visitor sessions own read" on visitor_sessions for select using (auth.uid() = user_id); end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'analytics_events' and policyname = 'analytics events own read') then create policy "analytics events own read" on analytics_events for select using (auth.uid() = user_id); end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'checkout_intents' and policyname = 'checkout intents own read') then create policy "checkout intents own read" on checkout_intents for select using (auth.uid() = user_id); end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'subscriptions' and policyname = 'subscriptions own read') then create policy "subscriptions own read" on subscriptions for select using (auth.uid() = user_id); end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'payment_transactions' and policyname = 'payment transactions own read') then create policy "payment transactions own read" on payment_transactions for select using (auth.uid() = user_id); end if;
end $$;

grant select on visitor_sessions, analytics_events, checkout_intents, subscriptions, payment_transactions to authenticated;
revoke insert, update, delete on visitor_sessions, analytics_events, checkout_intents, subscriptions, payment_transactions from anon, authenticated;

-- Server-only first-party reporting; historical presence is NOT synthesized into visits.
create schema if not exists crelavo_internal;
revoke all on schema crelavo_internal from public,anon,authenticated;
alter table public.profiles add column if not exists registered_at timestamptz;
insert into public.profiles(id,email,full_name,role,created_at,registered_at)
select u.id,u.email,nullif(left(u.raw_user_meta_data->>'full_name',160),''),'user',coalesce(u.created_at,now()),u.created_at
from auth.users u where u.email is not null on conflict(id) do nothing;
update public.profiles p set registered_at=u.created_at from auth.users u where u.id=p.id and p.registered_at is distinct from u.created_at;
create or replace function crelavo_internal.ensure_signup_profile() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.email is not null then
 insert into public.profiles(id,email,full_name,role,created_at,registered_at)
 values(new.id,new.email,nullif(left(new.raw_user_meta_data->>'full_name',160),''),'user',coalesce(new.created_at,now()),new.created_at)
 on conflict(id) do update set registered_at=coalesce(public.profiles.registered_at,excluded.registered_at);
 end if;
 return new;
end $$;
revoke all on function crelavo_internal.ensure_signup_profile() from public,anon,authenticated;
drop trigger if exists crelavo_signup_profile on auth.users;
create trigger crelavo_signup_profile after insert or update of email on auth.users for each row execute function crelavo_internal.ensure_signup_profile();

alter table public.visitor_sessions add column if not exists visitor_id text;
alter table public.visitor_sessions add column if not exists is_admin boolean not null default false;
alter table public.visitor_sessions add column if not exists active_seconds integer not null default 0;
alter table public.visitor_sessions add column if not exists page_views integer not null default 0;
alter table public.visitor_sessions add column if not exists device text not null default 'unknown';
create index if not exists visitor_sessions_browser_seen_idx on public.visitor_sessions(visitor_id,last_seen_at desc);
create index if not exists visitor_sessions_first_seen_idx on public.visitor_sessions(first_seen_at desc) where not is_admin;
create table if not exists public.crelavo_analytics_installation(id boolean primary key default true check(id),installed_at timestamptz not null default now());
insert into public.crelavo_analytics_installation(id) values(true) on conflict do nothing;
alter table public.crelavo_analytics_installation enable row level security;
revoke all on public.crelavo_analytics_installation, public.visitor_sessions, public.analytics_events from public,anon,authenticated;
grant select on public.crelavo_analytics_installation to service_role;
grant select,insert,update,delete on public.visitor_sessions,public.analytics_events,public.checkout_intents,public.subscriptions,public.payment_transactions to service_role;
create or replace function public.crelavo_record_visit(p_visitor text,p_user uuid,p_admin boolean,p_path text,p_title text,p_country text,p_device text,p_referrer text,p_source text,p_medium text,p_campaign text,p_term text,p_content text)
returns text language plpgsql security invoker set search_path='' as $$
declare s public.visitor_sessions%rowtype; t timestamptz:=clock_timestamp(); sid text; changed boolean;
begin
 if p_visitor !~ '^[a-zA-Z0-9_-]{16,160}$' or p_admin is null or p_path !~ '^/' or char_length(p_path)>500 or p_path~'^/(admin|api|wp-admin)(/|$)' and not p_admin then raise exception 'invalid_visit';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('visit:'||p_visitor,0));
 select * into s from public.visitor_sessions where visitor_id=p_visitor and is_admin=p_admin and last_seen_at>=t-interval '30 minutes' and (user_id is null or user_id=p_user) order by last_seen_at desc limit 1 for update;
 if found then
  sid:=s.anonymous_id;changed:=s.current_path is distinct from p_path;
  update public.visitor_sessions set user_id=coalesce(p_user,s.user_id),last_seen_at=t,updated_at=t,current_path=p_path,current_title=p_title,country=p_country,device=p_device,active_seconds=active_seconds+least(30,greatest(0,floor(extract(epoch from t-s.last_seen_at))::integer)),page_views=page_views+case when changed then 1 else 0 end where anonymous_id=sid;
 else
  sid:=gen_random_uuid()::text;changed:=true;
  insert into public.visitor_sessions(anonymous_id,visitor_id,user_id,is_admin,first_seen_at,last_seen_at,updated_at,current_path,current_title,first_touch_path,landing_path,referrer,source,utm_source,utm_medium,utm_campaign,utm_term,utm_content,country,device,page_views)
  values(sid,p_visitor,p_user,p_admin,t,t,t,p_path,p_title,p_path,p_path,p_referrer,p_source,p_source,p_medium,p_campaign,p_term,p_content,p_country,p_device,1);
 end if;
 if changed then insert into public.analytics_events(anonymous_id,session_id,user_id,event_name,path,occurred_at,metadata) values(p_visitor,sid,p_user,'page_view',p_path,t,jsonb_build_object('source',p_source,'admin',p_admin));end if;
 return sid;
end $$;
revoke all on function public.crelavo_record_visit(text,uuid,boolean,text,text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.crelavo_record_visit(text,uuid,boolean,text,text,text,text,text,text,text,text,text,text) to service_role;

create or replace function public.crelavo_traffic_report(p_days integer,p_owner_email text)
returns jsonb language sql stable security invoker set search_path='' as $$
with bounds as (select (date_trunc('day',now() at time zone 'Europe/Istanbul')-((least(30,greatest(1,p_days))-1)*interval '1 day')) at time zone 'Europe/Istanbul' as since),
visits as (select v.* from public.visitor_sessions v,bounds b where v.last_seen_at>=b.since and v.visitor_id is not null and not v.is_admin and not exists(select 1 from public.profiles p where p.id=v.user_id and (p.role='admin' or lower(p.email)=lower(coalesce(p_owner_email,''))))),
browser_links as (select visitor_id,case when count(distinct user_id)=1 then min(user_id::text) end as linked_user from visits group by visitor_id),
identities as (select v.*,coalesce(v.user_id::text,l.linked_user,'guest:'||v.visitor_id) as visitor_key,coalesce(v.user_id::text,l.linked_user) as account_key from visits v join browser_links l using(visitor_id)),
cohort as (select visitor_key,min(first_seen_at) as first_at,min(account_key) as account_key from identities group by visitor_key),
new_accounts as (select p.id,p.registered_at from public.profiles p,bounds b where p.registered_at>=b.since and p.role<>'admin' and lower(p.email)<>lower(coalesce(p_owner_email,''))),
paid as (select user_id,created_at as paid_at from public.payment_fulfillments where status='fulfilled' and amount_usd>0 and user_id is not null union all select r.user_id,r.paid_at from public.business_service_receipts r join public.business_creative_terms t on t.id=r.term_id where t.status='active' and r.subtotal_cents>0),
paid_subscriptions as (select t.user_id,t.starts_at as paid_at from public.business_creative_terms t where t.status='active' union all select f.user_id,f.created_at from public.payment_fulfillments f where f.status='fulfilled' and f.amount_usd>0 and f.billing_reason in ('subscription_create','subscription_cycle') and f.user_id is not null),
funnel as (select c.visitor_key, n.id is not null and n.registered_at>=c.first_at as registered,exists(select 1 from paid p where p.user_id::text=c.account_key and p.paid_at>=n.registered_at and p.paid_at>=c.first_at) and n.id is not null and n.registered_at>=c.first_at as paid,exists(select 1 from paid_subscriptions p where p.user_id::text=c.account_key and p.paid_at>=n.registered_at and p.paid_at>=c.first_at) and n.id is not null and n.registered_at>=c.first_at as subscribed from cohort c left join new_accounts n on n.id::text=c.account_key),
page_stats as (select e.path,count(*) as views from public.analytics_events e join identities v on v.anonymous_id=e.session_id,bounds b where e.event_name='page_view' and e.occurred_at>=b.since group by e.path order by views desc limit 25),
country_stats as (select coalesce(nullif(country,''),'Unknown') as country,count(distinct visitor_key) as visitors from identities group by 1 order by 2 desc limit 25),
source_stats as (select coalesce(nullif(source,''),'direct') as source,coalesce(nullif(utm_medium,''),'none') as medium,coalesce(nullif(utm_campaign,''),'—') as campaign,count(distinct visitor_key) as visitors,count(*) as visits from identities group by 1,2,3 order by 5 desc limit 40)
select jsonb_build_object('coverageStart',(select installed_at from public.crelavo_analytics_installation where id),'since',(select since from bounds),'uniqueVisitors',(select count(*) from cohort),'visits',(select count(*) from identities where first_seen_at>=(select since from bounds)),'avgActiveSeconds',(select coalesce(round(avg(active_seconds)),0) from identities),'pageViews',(select count(*) from public.analytics_events e join identities v on v.anonymous_id=e.session_id,bounds b where e.event_name='page_view' and e.occurred_at>=b.since),'newAccounts',(select count(*) from new_accounts),'totalAccounts',(select count(*) from public.profiles where role<>'admin' and lower(email)<>lower(coalesce(p_owner_email,''))),'linkedRegistrations',(select count(*) from funnel where registered),'linkedPaid',(select count(*) from funnel where registered and paid),'linkedSubscribed',(select count(*) from funnel where registered and paid and subscribed),'pages',coalesce((select jsonb_agg(to_jsonb(page_stats)) from page_stats),'[]'::jsonb),'countries',coalesce((select jsonb_agg(to_jsonb(country_stats)) from country_stats),'[]'::jsonb),'sources',coalesce((select jsonb_agg(to_jsonb(source_stats)) from source_stats),'[]'::jsonb));
$$;
revoke all on function public.crelavo_traffic_report(integer,text) from public,anon,authenticated;
grant execute on function public.crelavo_traffic_report(integer,text) to service_role;
