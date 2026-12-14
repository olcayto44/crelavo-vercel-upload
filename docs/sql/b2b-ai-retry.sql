-- Preserve every previous reservation and cap paid attempts across originals and retries.
create table if not exists public.b2b_ai_retry_history (
 company_key text not null references public.b2b_sales_companies(company_key),
 research_day date not null, slot smallint not null check(slot between 1 and 5),
 previous_attempt jsonb not null, archived_at timestamptz not null default now(),
 primary key(research_day,slot)
);
alter table public.b2b_ai_retry_history enable row level security;
revoke all on public.b2b_ai_retry_history from public,anon,authenticated;
grant select,insert on public.b2b_ai_retry_history to service_role;
create or replace function public.reserve_b2b_analysis(p_company text,p_day date,p_retry boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare old_row public.b2b_ai_analysis%rowtype; next_slot smallint;
begin
 perform pg_catalog.pg_advisory_xact_lock(76138541);
 if not exists(select 1 from public.b2b_sales_companies where company_key=p_company and stage<>'do_not_contact') then return 'blocked'; end if;
 select * into old_row from public.b2b_ai_analysis where company_key=p_company for update;
 if found then
  if old_row.status<>'failed' or not p_retry then return 'existing'; end if;
  if exists(select 1 from public.b2b_ai_retry_history where company_key=p_company) then return 'retry_limit'; end if;
 elsif p_retry then return 'existing';
 end if;
 select s::smallint into next_slot from pg_catalog.generate_series(1,5) s where not exists(select 1 from public.b2b_ai_analysis a where a.research_day=p_day and a.slot=s) and not exists(select 1 from public.b2b_ai_retry_history h where h.research_day=p_day and h.slot=s) order by s limit 1;
 if next_slot is null then return 'daily_limit'; end if;
 if old_row.company_key is not null then
  insert into public.b2b_ai_retry_history(company_key,research_day,slot,previous_attempt) values(old_row.company_key,old_row.research_day,old_row.slot,pg_catalog.to_jsonb(old_row));
  update public.b2b_ai_analysis set research_day=p_day,slot=next_slot,status='reserved',result=null,provider_model=null,input_tokens=null,output_tokens=null,updated_at=now() where company_key=p_company;
 else
  insert into public.b2b_ai_analysis(company_key,research_day,slot,status) values(p_company,p_day,next_slot,'reserved');
 end if;
 return 'reserved';
end;$$;
revoke all on function public.reserve_b2b_analysis(text,date,boolean) from public,anon,authenticated;
grant execute on function public.reserve_b2b_analysis(text,date,boolean) to service_role;
