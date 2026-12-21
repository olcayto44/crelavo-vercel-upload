-- Apply after b2b-research-foundation and b2b-sales-workspace.
begin;
alter table public.b2b_research_runs drop constraint if exists b2b_research_runs_requested_check;
alter table public.b2b_research_runs add constraint b2b_research_runs_requested_check check(requested between 1 and 1000);

-- Only import documented marketing opt-ins. Research rows never create consent.
create table if not exists public.b2b_email_consent (
 email text primary key check(email=lower(trim(email)) and email ~ '^[^[:space:],;<>@]+@[^[:space:],;<>@]+[.][^[:space:],;<>@]+$'),
 company_key text not null references public.b2b_sales_companies(company_key),
 consent_at timestamptz not null,
 evidence text not null check(length(trim(evidence))>0),
 revoked_at timestamptz,
 unsubscribe_token uuid unique not null default gen_random_uuid()
);
create table if not exists public.b2b_email_queue (
 id uuid primary key default gen_random_uuid(),
 email text not null references public.b2b_email_consent(email),
 campaign text not null,
 subject text not null check(length(trim(subject)) between 1 and 200 and subject !~ E'[\r\n]'),
 body text not null check(length(trim(body)) between 1 and 20000),
 approved_at timestamptz,
 state text not null default 'pending' check(state in ('pending','reserved','accepted','failed','blocked')),
 send_day date,
 provider_id text,
 unique(campaign,email), unique(send_day,email)
);
alter table public.b2b_email_consent enable row level security;
alter table public.b2b_email_queue enable row level security;
revoke all on public.b2b_email_consent,public.b2b_email_queue from public,anon,authenticated;
grant select,insert,update on public.b2b_email_consent,public.b2b_email_queue to service_role;

-- Countries correspond to the eight research cities. IANA zones follow DST.
create or replace function public.b2b_email_eligible(at_time timestamptz)
returns table(job uuid,recipient text,mail_subject text,mail_body text,token uuid)
language sql stable security invoker set search_path=public as $$
 select q.id,q.email,q.subject,q.body,c.unsubscribe_token
 from b2b_email_queue q join b2b_email_consent c using(email)
 join b2b_sales_companies s using(company_key)
 join (values ('TR','Europe/Istanbul'),('US','America/New_York'),
 ('GB','Europe/London'),('DE','Europe/Berlin'),('AE','Asia/Dubai'),
 ('QA','Asia/Qatar'),('SG','Asia/Singapore'),('CA','America/Toronto')) z(country,zone)
 on z.country=s.country
 where c.revoked_at is null and s.stage<>'do_not_contact'
 and c.consent_at<=q.approved_at and q.approved_at<=at_time
 -- Only campaigns approved by the local opening time join today's batches.
 and (q.approved_at at time zone z.zone) <= (at_time at time zone z.zone)::date + time '09:00'
 and extract(hour from at_time at time zone z.zone) between 9 and 16
$$;

create or replace function public.claim_b2b_email()
returns table(job uuid) language plpgsql security invoker set search_path=public as $$
declare
 today date := (now() at time zone 'Europe/Istanbul')::date;
 remaining integer;
begin
 perform pg_advisory_xact_lock(hashtext('crelavo-b2b-email'));
 select 500-count(*) into remaining from b2b_email_queue where send_day=today;
 if remaining<=0 then return; end if;
 return query
 with candidates as (
   select distinct on(q.email) q.id,q.approved_at
   from b2b_email_queue q join b2b_email_eligible(now()) e on e.job=q.id
   where q.state='pending' and q.send_day is null
   and not exists(select 1 from b2b_email_queue sent where sent.email=q.email and sent.send_day=today)
   order by q.email,q.approved_at,q.id
 ), batch as (select id from candidates order by approved_at,id limit least(10,remaining))
 update b2b_email_queue q set state='reserved',send_day=today
 from batch where q.id=batch.id and q.state='pending' returning q.id;
end $$;

create or replace function public.read_b2b_email(job_id uuid)
returns table(recipient text,mail_subject text,mail_body text,token uuid)
language sql stable security invoker set search_path=public as $$
 select e.recipient,e.mail_subject,e.mail_body,e.token from b2b_email_eligible(now()) e
 join b2b_email_queue q on q.id=e.job where q.id=job_id and q.state='reserved'
 and q.send_day=(now() at time zone 'Europe/Istanbul')::date
$$;
revoke all on function public.b2b_email_eligible(timestamptz),public.claim_b2b_email(),public.read_b2b_email(uuid) from public,anon,authenticated;
grant execute on function public.b2b_email_eligible(timestamptz),public.claim_b2b_email(),public.read_b2b_email(uuid) to service_role;
-- The owner explicitly approves the content and selected addresses, never a dynamic audience.
create or replace function public.queue_b2b_campaign(market text, addresses text[], campaign_id text, title text, content_text text)
returns integer language plpgsql security invoker set search_path=public as $$
declare added integer;
begin
 if cardinality(addresses) not between 1 and 500 or length(trim(campaign_id)) not between 1 and 100 then
   raise exception 'Invalid campaign';
 end if;
 insert into b2b_email_queue(email,campaign,subject,body,approved_at)
 select c.email,campaign_id,title,content_text,now()
 from b2b_email_consent c join b2b_sales_companies s using(company_key)
 where c.email=any(addresses) and c.revoked_at is null and c.consent_at<=now()
 and s.country=market and s.stage<>'do_not_contact'
 on conflict(campaign,email) do nothing;
 get diagnostics added=row_count;
 return added;
end $$;
revoke all on function public.queue_b2b_campaign(text,text[],text,text,text) from public,anon,authenticated;
grant execute on function public.queue_b2b_campaign(text,text[],text,text,text) to service_role;
commit;
