alter table public.b2b_ai_analysis drop constraint b2b_ai_analysis_slot_check, add constraint b2b_ai_analysis_slot_check check (slot between 1 and 18);
alter table public.b2b_ai_retry_history drop constraint b2b_ai_retry_history_slot_check, add constraint b2b_ai_retry_history_slot_check check (slot between 1 and 18);
do $migration$
declare def text;
begin
 select pg_get_functiondef('public.reserve_b2b_analysis(text,date,boolean)'::regprocedure) into def;
 if position('generate_series(1,10)' in def)=0 then raise exception 'Unexpected quota function'; end if;
 execute replace(def,'generate_series(1,10)','generate_series(1,18)');
end $migration$;
alter table public.b2b_email_queue add column follow_text text, add column follow_title text, add column accepted_at timestamptz, add column follow_parent uuid unique references public.b2b_email_queue(id);
CREATE OR REPLACE FUNCTION public.queue_b2b_sequence(market text, addresses text[], campaign_id text, title text, content_text text, reminder_subject text, reminder_body text)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare added integer;
begin
 if cardinality(addresses) not between 1 and 500 or length(trim(campaign_id)) not between 1 and 100 then
   raise exception 'Invalid campaign';
 end if;
 insert into b2b_email_queue(email,campaign,subject,body,approved_at,follow_title,follow_text)
 select c.email,campaign_id,title,content_text,now(),reminder_subject,reminder_body
 from b2b_email_consent c join b2b_sales_companies s using(company_key)
 where c.email=any(addresses) and c.revoked_at is null and c.consent_at<=now()
 and s.country=market and s.stage in ('research','reviewed','inquiry','quote','negotiation')
 on conflict(campaign,email) do nothing;
 get diagnostics added=row_count;
 return added;
end $function$
;
revoke all on function public.queue_b2b_sequence(text,text[],text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.queue_b2b_sequence(text,text[],text,text,text,text,text) to service_role;
create or replace function public.prepare_b2b_reminders() returns void language sql security definer set search_path='' as $$
insert into public.b2b_email_queue(email,campaign,subject,body,approved_at,follow_parent)
select q.email,'reminder-'||q.id::text,q.follow_title,q.follow_text,q.approved_at,q.id
from public.b2b_email_queue q join public.b2b_email_consent c using(email)
join public.b2b_sales_companies s using(company_key)
where q.state='accepted' and q.follow_parent is null and q.follow_text is not null and q.follow_title is not null
and q.accepted_at between now()-interval '7 days' and now()-interval '72 hours'
and c.revoked_at is null and c.consent_at<=q.approved_at and s.stage in ('research','reviewed','inquiry','quote','negotiation')
and not exists(select 1 from auth.users u join public.business_service_receipts r on u.id=r.user_id where lower(u.email)=q.email and r.paid_at>=q.approved_at)
and not exists(select 1 from public.b2b_email_queue z where z.follow_parent=q.id)
on conflict do nothing
$$;
revoke all on function public.prepare_b2b_reminders() from public,anon,authenticated;
grant execute on function public.prepare_b2b_reminders() to service_role;
create or replace function public.b2b_reminder_gate(p_job uuid) returns text language sql security definer set search_path='' as $$
select case when q.follow_parent is null then 'original'
 when p.accepted_at between now()-interval '7 days' and now()-interval '72 hours' and p.state='accepted' and p.email=q.email
 and s.stage in ('research','reviewed','inquiry','quote','negotiation')
 and not exists(select 1 from auth.users u join public.business_service_receipts r on u.id=r.user_id where lower(u.email)=q.email and r.paid_at>=q.approved_at)
 then p.provider_id::text else null end
from public.b2b_email_queue q left join public.b2b_email_queue p on p.id=q.follow_parent join public.b2b_email_consent c on c.email=q.email join public.b2b_sales_companies s on s.company_key=c.company_key
where q.id=p_job and c.revoked_at is null and c.consent_at<=q.approved_at and q.state='reserved'
$$;
revoke all on function public.b2b_reminder_gate(uuid) from public,anon,authenticated;
grant execute on function public.b2b_reminder_gate(uuid) to service_role;
-- Like b2b_verified_sales, expose only fixed aggregate output, never raw auth rows.
revoke all on function public.b2b_conversion_summary() from public,anon,authenticated;
alter function public.b2b_conversion_summary() security definer;

create or replace function public.b2b_campaign_metrics()
returns table(campaign_name text,approved bigint,accepted bigint,followed bigint,blocked bigint,failed bigint)
language sql stable set search_path='' as $$
select q.campaign,count(*),count(*) filter(where q.state='accepted'),count(*) filter(where f.state='accepted'),
 count(*) filter(where q.state='blocked')+count(*) filter(where f.state='blocked'),
 count(*) filter(where q.state='failed')+count(*) filter(where f.state='failed')
from public.b2b_email_queue q left join public.b2b_email_queue f on f.follow_parent=q.id
where q.follow_parent is null group by q.campaign order by max(q.approved_at) desc limit 30
$$;
revoke all on function public.b2b_campaign_metrics() from public,anon,authenticated;
grant execute on function public.b2b_campaign_metrics() to service_role;
