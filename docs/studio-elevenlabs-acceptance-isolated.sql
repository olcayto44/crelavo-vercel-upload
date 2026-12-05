create table public.studio_elevenlabs_acceptance (
 suite text primary key check(suite='elevenlabs-tts-20261204-v1'),
 state text not null check(state in ('claimed','artifact_verified','review_required')),
 claimed_at timestamptz not null default now(),completed_at timestamptz,
 evidence jsonb not null default '{}'::jsonb check(jsonb_typeof(evidence)='object' and octet_length(evidence::text)<=8000)
);
alter table public.studio_elevenlabs_acceptance enable row level security;
revoke all on public.studio_elevenlabs_acceptance from public,anon,authenticated;
grant select,insert,update on public.studio_elevenlabs_acceptance to service_role;