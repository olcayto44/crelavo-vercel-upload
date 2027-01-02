-- Stage only; install after the Space research and Business CRM/consent SQL.
-- No mail queue, dispatch, provider integration, or Business writes.
begin;
create table if not exists public.b2b_space_email_consent (
 email text primary key check(char_length(email)<=254 and email=lower(trim(email)) and email ~ '^[^[:space:],;<>@]+@[^[:space:],;<>@]+[.][^[:space:],;<>@]+$'),
 company_key text not null references public.b2b_space_companies(company_key),
 evidence_ref text not null check(char_length(trim(evidence_ref)) between 1 and 500),
 confirmed_at timestamptz not null,
 recorded_at timestamptz not null default now(),
 revoked_at timestamptz,
 check(confirmed_at<=recorded_at),
 check(revoked_at is null or revoked_at>=recorded_at)
);
create index if not exists b2b_space_consent_company_idx on public.b2b_space_email_consent(company_key,email);
alter table public.b2b_space_email_consent enable row level security;
revoke all on table public.b2b_space_email_consent from public,anon,authenticated,service_role;
grant select,insert on table public.b2b_space_email_consent to service_role;
grant update(revoked_at) on table public.b2b_space_email_consent to service_role;

-- Existing Business suppressions are consulted, never copied as consent.
create or replace function public.b2b_space_business_blocked(p_company text,p_email text)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.b2b_sales_companies s where s.company_key=p_company and s.stage='do_not_contact')
 or exists(select 1 from public.b2b_email_consent c join public.b2b_sales_companies s using(company_key)
 where c.email=p_email and (c.revoked_at is not null or s.stage='do_not_contact'))
$$;
revoke all on function public.b2b_space_business_blocked(text,text) from public,anon,authenticated;
grant execute on function public.b2b_space_business_blocked(text,text) to service_role;

create or replace view public.b2b_space_consent_status with (security_invoker=true) as
select c.email,c.company_key,c.evidence_ref,c.confirmed_at,c.recorded_at,c.revoked_at,
 case when c.revoked_at is not null then 'revoked'
 when public.b2b_space_business_blocked(c.company_key,c.email) then 'blocked'
 else 'recorded' end as status
from public.b2b_space_email_consent c;
revoke all on table public.b2b_space_consent_status from public,anon,authenticated,service_role;
grant select on table public.b2b_space_consent_status to service_role;

create or replace function public.record_b2b_space_consent(p_company text,p_email text,p_evidence text,p_confirmed_at timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare inserted integer;
begin
 if p_company is null or p_email is null or p_evidence is null or p_confirmed_at is null
 or char_length(trim(p_evidence)) not between 1 and 500 or p_confirmed_at>now()
 or not exists(select 1 from public.b2b_space_companies where company_key=p_company)
 or public.b2b_space_business_blocked(p_company,p_email) then return false; end if;
 insert into public.b2b_space_email_consent(company_key,email,evidence_ref,confirmed_at)
 values(p_company,p_email,trim(p_evidence),p_confirmed_at)
 on conflict(email) do nothing;
 get diagnostics inserted=row_count;
 return inserted=1;
end;
$$;
create or replace function public.revoke_b2b_space_consent(p_company text,p_email text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare affected integer;
begin
 update public.b2b_space_email_consent set revoked_at=now()
 where company_key=p_company and email=p_email and revoked_at is null;
 get diagnostics affected=row_count;
 return affected=1;
end;
$$;
revoke all on function public.record_b2b_space_consent(text,text,text,timestamptz),public.revoke_b2b_space_consent(text,text) from public,anon,authenticated;
grant execute on function public.record_b2b_space_consent(text,text,text,timestamptz),public.revoke_b2b_space_consent(text,text) to service_role;
commit;
