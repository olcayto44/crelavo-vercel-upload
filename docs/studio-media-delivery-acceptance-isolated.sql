-- Explicit one-shot isolated acceptance, no live customer accounts.
create table public.studio_media_delivery_acceptance (
 suite text primary key check(suite='media-delivery-auth-20261205-v1'),
 state text not null default 'claimed' check(state in ('claimed','verified','review_required')),
 evidence jsonb not null default '{}'::jsonb check(octet_length(evidence::text)<8000),
 created_at timestamptz not null default now(),
 completed_at timestamptz
);
alter table public.studio_media_delivery_acceptance enable row level security;
revoke all on public.studio_media_delivery_acceptance from public,anon,authenticated;
grant select,insert,update on public.studio_media_delivery_acceptance to service_role;
