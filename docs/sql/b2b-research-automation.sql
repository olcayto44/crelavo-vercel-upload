create table if not exists public.b2b_research_automation (
 id smallint primary key check(id=1), enabled boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.b2b_research_automation enable row level security;
revoke all on table public.b2b_research_automation from public, anon, authenticated;
grant select, update on table public.b2b_research_automation to service_role;
insert into public.b2b_research_automation(id,enabled) values(1,false) on conflict(id) do nothing;
