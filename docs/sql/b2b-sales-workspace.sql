create table if not exists public.b2b_sales_companies (
 company_key text primary key check (char_length(company_key) between 3 and 300),
 name text not null check (char_length(name) between 1 and 300),
 domain text not null, country text not null, sector text not null,
 research_day date not null references public.b2b_research_runs(research_day),
 suggested_service text not null,
 stage text not null default 'research' check(stage in ('research','reviewed','inquiry','quote','negotiation','won_reported','lost','do_not_contact')),
 notes text not null default '' check(char_length(notes)<=3000),
 offer_draft text not null default '' check(char_length(offer_draft)<=5000),
 sale_reference text not null default '' check(char_length(sale_reference)<=200),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(stage<>'won_reported' or char_length(trim(sale_reference))>0)
);
alter table public.b2b_sales_companies enable row level security;
revoke all on table public.b2b_sales_companies from public, anon, authenticated;
grant select,insert,update on table public.b2b_sales_companies to service_role;
-- No emails, consent flags, or automatic dispatch path in this research CRM.
