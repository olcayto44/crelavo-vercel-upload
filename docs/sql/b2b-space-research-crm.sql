-- Reviewed deployment SQL; apply only after the deferred database is available.
-- Separate research-only CRM. No email fields, consent, dispatch, or modification of Business.
begin;
create table if not exists public.b2b_space_research_runs (
 research_day date primary key,
 market text not null check(market in ('TR','US','GB','DE','AE','QA','SG','CA')),
 segment text not null check(segment in ('real-estate','developers','architects','interior-design','property','retail','hospitality','landscape')),
 provider_category text not null check(provider_category ~ '^[a-z_]{1,80}$'),
 suggested_service text not null check(char_length(suggested_service) between 1 and 500),
 requested integer not null check(requested=1000),
 status text not null default 'reserved' check(status in ('reserved','completed','failed')),
 received integer check(received between 0 and requested),
 qualified integer check(qualified between 0 and received),
 added integer check(added between 0 and qualified),
 provider_cost_usd numeric check(provider_cost_usd>=0),
 created_at timestamptz not null default now(),
 completed_at timestamptz,
 check(status<>'completed' or (received is not null and qualified is not null and added is not null and completed_at is not null))
);
create table if not exists public.b2b_space_companies (
 company_key text primary key check(char_length(company_key) between 3 and 300),
 name text not null check(char_length(name) between 1 and 300 and position('@' in name)=0),
 domain text not null check(char_length(domain) between 3 and 253 and domain ~ '^[a-z0-9.-]+$'),
 country text not null check(country in ('TR','US','GB','DE','AE','QA','SG','CA')),
 city text not null check(char_length(city)<=300 and position('@' in city)=0),
 segment text not null,
 suggested_service text not null,
 research_day date not null references public.b2b_space_research_runs(research_day),
 permission text not null default 'not_established' check(permission='not_established'),
 created_at timestamptz not null default now(),
 check(company_key=country||':'||domain)
);
create index if not exists b2b_space_companies_day_idx on public.b2b_space_companies(research_day desc,company_key);
alter table public.b2b_space_research_runs enable row level security;
alter table public.b2b_space_companies enable row level security;
revoke all on table public.b2b_space_research_runs,public.b2b_space_companies from public,anon,authenticated,service_role;
grant select,insert,update on table public.b2b_space_research_runs to service_role;
grant select,insert on table public.b2b_space_companies to service_role;

-- Atomic completion: a reserved date is locked before importing; repeat completion cannot change CRM.
create or replace function public.complete_b2b_space_research(p_day date,p_received integer,p_cost numeric,p_companies jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare run public.b2b_space_research_runs%rowtype; n integer; inserted integer;
begin
 select * into run from public.b2b_space_research_runs where research_day=p_day for update;
 if not found or run.status<>'reserved' then raise exception 'research not reserved'; end if;
 if p_received is null or p_received<0 or p_received>run.requested or (p_cost is not null and p_cost<0) or jsonb_typeof(p_companies) is distinct from 'array' then raise exception 'invalid report'; end if;
 n:=jsonb_array_length(p_companies);
 if n>p_received then raise exception 'invalid candidate count'; end if;
 insert into public.b2b_space_companies(company_key,name,domain,country,city,segment,suggested_service,research_day)
 select c.company_key,c.name,c.domain,run.market,c.city,run.segment,run.suggested_service,p_day
 from jsonb_to_recordset(p_companies) as c(company_key text,name text,domain text,city text)
 on conflict(company_key) do nothing;
 get diagnostics inserted=row_count;
 update public.b2b_space_research_runs set status='completed',received=p_received,qualified=n,added=inserted,provider_cost_usd=p_cost,completed_at=now() where research_day=p_day;
 return inserted;
end;
$$;
revoke all on function public.complete_b2b_space_research(date,integer,numeric,jsonb) from public,anon,authenticated;
grant execute on function public.complete_b2b_space_research(date,integer,numeric,jsonb) to service_role;
commit;
