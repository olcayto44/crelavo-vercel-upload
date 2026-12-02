-- Test environment schema parity only. Production already has this table.
create table public.payment_provider_events (
 provider text not null,
 event_id text not null,
 event_type text not null,
 user_id uuid references public.profiles(id) on delete set null,
 payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 primary key(provider,event_id)
);
alter table public.payment_provider_events enable row level security;
revoke all on public.payment_provider_events from public,anon,authenticated;
grant select,insert,update on public.payment_provider_events to service_role;
