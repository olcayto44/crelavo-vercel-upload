-- Staged only, after b2b-capacity.sql and existing Business reminder migration.
-- No cron, provider registration or dispatch activation. No historical status inference.
begin;
alter table public.b2b_email_queue add column if not exists accepted_at timestamptz;
alter table public.b2b_email_queue add column if not exists delivery_status text check(delivery_status in ('sent','delayed','failed','delivered','suppressed','bounced','complained'));
alter table public.b2b_email_queue add column if not exists delivery_event_at timestamptz;
create index if not exists b2b_business_delivery_provider_idx on public.b2b_email_queue(provider_id,email) where state='accepted';
create table if not exists public.b2b_business_delivery_events(
 event_id text primary key check(char_length(event_id) between 1 and 150),
 job uuid not null references public.b2b_email_queue(id),
 event_status text not null check(event_status in ('sent','delayed','failed','delivered','suppressed','bounced','complained')),
 event_at timestamptz not null,
 received_at timestamptz not null default now()
);
alter table public.b2b_business_delivery_events enable row level security;
revoke all on public.b2b_business_delivery_events from public,anon,authenticated,service_role;
grant select,insert on public.b2b_business_delivery_events to service_role;
grant update(delivery_status,delivery_event_at) on public.b2b_email_queue to service_role;

create or replace function public.b2b_business_event_rank(p_status text)
returns integer language sql immutable security invoker set search_path='' as $$
 select case p_status when 'sent' then 1 when 'delayed' then 2 when 'failed' then 3
 when 'delivered' then 4 when 'suppressed' then 5 when 'bounced' then 6 when 'complained' then 7 else 0 end
$$;
create or replace function public.record_b2b_business_delivery(p_event text,p_provider uuid,p_recipient text,p_status text,p_at timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare q public.b2b_email_queue%rowtype; n integer;
begin
 if p_event is null or p_event !~ '^[A-Za-z0-9_-]{1,150}$' or p_provider is null or p_recipient is null
 or public.b2b_business_event_rank(p_status)=0 or p_at is null or p_at>now()+interval '5 minutes' then raise exception 'invalid event'; end if;
 begin
  select * into strict q from public.b2b_email_queue where provider_id=p_provider::text and email=p_recipient and state='accepted' for update;
 exception when no_data_found then return false;
 end;
 -- A duplicate provider/recipient mapping raises and rolls back; never guess a job.
 if q.accepted_at is null then return false; end if;
 if p_at<q.accepted_at-interval '5 minutes' then raise exception 'invalid event time'; end if;
 insert into public.b2b_business_delivery_events(event_id,job,event_status,event_at) values(p_event,q.id,p_status,p_at) on conflict(event_id) do nothing;
 get diagnostics n=row_count;
 if n=0 then return exists(select 1 from public.b2b_business_delivery_events where event_id=p_event and job=q.id and event_status=p_status and event_at=p_at); end if;
 if public.b2b_business_event_rank(p_status)>public.b2b_business_event_rank(q.delivery_status)
 or (p_status=q.delivery_status and (q.delivery_event_at is null or p_at>q.delivery_event_at)) then
  update public.b2b_email_queue set delivery_status=p_status,delivery_event_at=p_at where id=q.id;
 end if;
 -- Stop Business marketing on any bounce, complaint or suppression. Never create consent.
 if p_status in ('bounced','complained','suppressed') then
  update public.b2b_email_consent set revoked_at=now() where email=q.email and revoked_at is null;
 end if;
 return true;
end;
$$;
revoke all on function public.b2b_business_event_rank(text),public.record_b2b_business_delivery(text,uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.b2b_business_event_rank(text),public.record_b2b_business_delivery(text,uuid,text,text,timestamptz) to service_role;
commit;
