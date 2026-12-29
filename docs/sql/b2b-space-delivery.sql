-- Staged only, after b2b-space-dispatch.sql. Does not enable dispatch or install a cron.
begin;
alter table public.b2b_space_campaign_queue add column if not exists delivery_status text check(delivery_status in ('sent','delayed','failed','delivered','suppressed','bounced','complained'));
alter table public.b2b_space_campaign_queue add column if not exists delivery_event_at timestamptz;
create table if not exists public.b2b_space_delivery_events(
 event_id text primary key check(char_length(event_id) between 1 and 150),
 job uuid not null references public.b2b_space_campaign_queue(id),
 event_status text not null check(event_status in ('sent','delayed','failed','delivered','suppressed','bounced','complained')),
 event_at timestamptz not null,
 received_at timestamptz not null default now()
);
alter table public.b2b_space_delivery_events enable row level security;
revoke all on public.b2b_space_delivery_events from public,anon,authenticated,service_role;
grant select,insert on public.b2b_space_delivery_events to service_role;
grant update(delivery_status,delivery_event_at) on public.b2b_space_campaign_queue to service_role;

-- Negative terminal events cannot be erased by delayed/out-of-order positive events.
create or replace function public.b2b_space_event_rank(p_status text)
returns integer language sql immutable security invoker set search_path='' as $$
 select case p_status when 'sent' then 1 when 'delayed' then 2 when 'failed' then 3
 when 'delivered' then 4 when 'suppressed' then 5 when 'bounced' then 6 when 'complained' then 7 else 0 end
$$;
create or replace function public.record_b2b_space_delivery(p_event text,p_provider uuid,p_recipient text,p_status text,p_at timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare q public.b2b_space_campaign_queue%rowtype; n integer;
begin
 if p_event is null or char_length(p_event) not between 1 and 150 or public.b2b_space_event_rank(p_status)=0
 or p_at is null or p_at>now()+interval '5 minutes' then raise exception 'invalid event'; end if;
 select * into q from public.b2b_space_campaign_queue where provider_id=p_provider and email=p_recipient and state='accepted' for update;
 -- The webhook may arrive before provider acceptance is persisted. Return false for retry.
 if not found then return false; end if;
 if p_at<q.accepted_at-interval '5 minutes' then raise exception 'invalid event time'; end if;
 insert into public.b2b_space_delivery_events(event_id,job,event_status,event_at) values(p_event,q.id,p_status,p_at) on conflict(event_id) do nothing;
 get diagnostics n=row_count;
 if n=0 then return exists(select 1 from public.b2b_space_delivery_events where event_id=p_event and job=q.id and event_status=p_status and event_at=p_at); end if;
 if public.b2b_space_event_rank(p_status)>public.b2b_space_event_rank(q.delivery_status)
 or (p_status=q.delivery_status and (q.delivery_event_at is null or p_at>q.delivery_event_at)) then
  update public.b2b_space_campaign_queue set delivery_status=p_status,delivery_event_at=p_at where id=q.id;
 end if;
 -- Conservative opt-out policy: any bounce, complaint or provider suppression stops future Space messages.
 if p_status in ('bounced','complained','suppressed') then
  update public.b2b_space_email_consent set revoked_at=now() where email=q.email and revoked_at is null;
 end if;
 return true;
end;
$$;

-- Single authoritative IANA timezone mapping used by both preview and real claim window.
create or replace function public.b2b_space_market_zone(p_market text)
returns text language sql immutable security invoker set search_path='' as $$
 select case p_market when 'TR' then 'Europe/Istanbul' when 'US' then 'America/New_York'
 when 'GB' then 'Europe/London' when 'DE' then 'Europe/Berlin' when 'AE' then 'Asia/Dubai'
 when 'QA' then 'Asia/Qatar' when 'SG' then 'Asia/Singapore' when 'CA' then 'America/Toronto' end
$$;
create or replace function public.b2b_space_window_at(p_market text,p_approved timestamptz,p_now timestamptz)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(local_now::time>=time '09:00' and local_now::time<time '17:00'
 and p_approved<=p_now and (p_approved at time zone zone)::date<local_now::date,false)
 from (select public.b2b_space_market_zone(p_market) as zone) z
 cross join lateral (select p_now at time zone z.zone as local_now) t
$$;
create or replace function public.b2b_space_window(p_market text,p_approved timestamptz)
returns boolean language sql stable security invoker set search_path='' as $$
 select public.b2b_space_window_at(p_market,p_approved,now())
$$;
create or replace function public.b2b_space_delivery_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('accepted',count(*) filter(where state='accepted'),
 'awaiting',count(*) filter(where state='accepted' and coalesce(delivery_status,'sent')='sent'),
 'delayed',count(*) filter(where delivery_status='delayed'),
 'delivered',count(*) filter(where delivery_status='delivered'),
 'failed',count(*) filter(where state='failed' or delivery_status='failed'),
 'blocked',count(*) filter(where state='blocked'),
 'bounced',count(*) filter(where delivery_status='bounced'),
 'complained',count(*) filter(where delivery_status='complained'),
 'suppressed',count(*) filter(where delivery_status='suppressed'),
 'reserved',count(*) filter(where state='reserved'),
 'databaseReady',public.b2b_space_dispatch_ready(),
 'windows',(select jsonb_agg(jsonb_build_object('market',market,'zone',zone,'local',to_char(now() at time zone zone,'YYYY-MM-DD HH24:MI'),'open',public.b2b_space_window_at(market,now()-interval '2 days',now())) order by market)
 from (select market,public.b2b_space_market_zone(market) zone from unnest(array['TR','US','GB','DE','AE','QA','SG','CA']) market) markets))
 from public.b2b_space_campaign_queue
$$;
revoke all on function public.b2b_space_event_rank(text),public.record_b2b_space_delivery(text,uuid,text,text,timestamptz),public.b2b_space_market_zone(text),public.b2b_space_window_at(text,timestamptz,timestamptz),public.b2b_space_delivery_summary() from public,anon,authenticated;
grant execute on function public.b2b_space_event_rank(text),public.record_b2b_space_delivery(text,uuid,text,text,timestamptz),public.b2b_space_market_zone(text),public.b2b_space_window_at(text,timestamptz,timestamptz),public.b2b_space_delivery_summary() to service_role;
commit;
