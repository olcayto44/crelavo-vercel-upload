create table if not exists public.b2b_ai_analysis (
 company_key text primary key references public.b2b_sales_companies(company_key),
 research_day date not null, slot smallint not null check(slot between 1 and 5),
 status text not null default 'reserved' check(status in ('reserved','completed','failed')),
 result jsonb, provider_model text, input_tokens integer check(input_tokens>=0),
 output_tokens integer check(output_tokens>=0), created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(research_day,slot)
);
alter table public.b2b_ai_analysis enable row level security;
revoke all on table public.b2b_ai_analysis from public,anon,authenticated;
grant select,insert,update on table public.b2b_ai_analysis to service_role;
