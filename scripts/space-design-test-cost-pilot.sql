-- TEST PROJECT ONLY. Do not apply to production.
create table public.space_design_cost_pilot_receipts (
 pilot_id text not null check (pilot_id ~ '^[a-z0-9-]{8,80}$'),
 step text not null check (step in ('image','review','animation')),
 provider text not null check (provider in ('openai','poyo')),
 model text not null check (length(model) between 1 and 100),
 state text not null check (state in ('started','submitted','completed','rejected','reconcile_required')),
 provider_request_id text check (length(provider_request_id)<=200),
 usage jsonb not null default '{}'::jsonb check (jsonb_typeof(usage)='object' and octet_length(usage::text)<=8192),
 estimated_micro_usd bigint check (estimated_micro_usd>=0 and estimated_micro_usd<=100000000),
 artifact_sha text check (artifact_sha ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(pilot_id,step)
);
alter table public.space_design_cost_pilot_receipts enable row level security;
revoke all on public.space_design_cost_pilot_receipts from public,anon,authenticated,service_role;
grant select,insert,update on public.space_design_cost_pilot_receipts to service_role;
comment on table public.space_design_cost_pilot_receipts is 'Isolated test provider requests, not commercial settlements or account invoice evidence. No user-facing access.';
