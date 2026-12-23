alter table public.b2b_ai_analysis drop constraint b2b_ai_analysis_slot_check, add constraint b2b_ai_analysis_slot_check check (slot between 1 and 10);
alter table public.b2b_ai_retry_history drop constraint b2b_ai_retry_history_slot_check, add constraint b2b_ai_retry_history_slot_check check (slot between 1 and 10);
do $migration$
declare def text;
begin
 select pg_get_functiondef('public.reserve_b2b_analysis(text,date,boolean)'::regprocedure) into def;
 if position('generate_series(1,5)' in def)=0 then raise exception 'Unexpected quota function'; end if;
 execute replace(def,'generate_series(1,5)','generate_series(1,10)');
end $migration$;
create or replace function public.b2b_conversion_summary()
returns table(contacted bigint,converted bigint,receipts bigint,gross_cents numeric)
language sql stable security invoker set search_path='' as $$
 with sent as (
 select e.company_key,q.email,min(q.send_day) first_day
 from public.b2b_email_queue q join public.b2b_email_consent e using(email)
 join public.b2b_sales_companies c using(company_key)
 where q.state='accepted' and q.send_day is not null and e.revoked_at is null and e.consent_at<=q.approved_at and c.stage<>'do_not_contact'
 group by e.company_key,q.email
 ), payments as (
 select s.company_key,r.subtotal_cents from sent s
 join auth.users u on lower(trim(u.email))=s.email and u.email_confirmed_at is not null
 join public.business_service_receipts r on r.user_id=u.id
 join public.business_creative_terms t on t.id=r.term_id and t.user_id=u.id
 where (r.paid_at at time zone 'Europe/Istanbul')::date>s.first_day and (r.paid_at at time zone 'Europe/Istanbul')::date<=s.first_day+30
 )
 select (select count(distinct company_key) from sent),count(distinct company_key),count(*),coalesce(sum(subtotal_cents),0)::numeric from payments
$$;
revoke all on function public.b2b_conversion_summary() from public,anon,authenticated;
grant execute on function public.b2b_conversion_summary() to service_role;