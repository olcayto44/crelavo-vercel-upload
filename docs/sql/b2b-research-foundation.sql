-- Apply only after review. No marketing recipients or outbound messages are created.
create table if not exists public.b2b_research_runs (
 research_day date primary key,
 market text not null,
 sector text not null,
 requested integer not null check (requested between 1 and 1000),
 status text not null default 'reserved' check(status in ('reserved','completed','failed')),
 result jsonb,
 created_at timestamptz not null default now()
);
alter table public.b2b_research_runs enable row level security;
revoke all on table public.b2b_research_runs from public, anon, authenticated;
grant select, insert, update on table public.b2b_research_runs to service_role;
-- One run per Istanbul calendar day; a timeout is not retried automatically.
