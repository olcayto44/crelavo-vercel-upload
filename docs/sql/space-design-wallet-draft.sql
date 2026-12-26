begin;
create table if not exists public.space_design_tariffs(
 action text primary key check(action in ('generate','hd','2k','4k','presentation','transition','animation')),
 credits integer not null check(credits>0),
 enabled boolean not null default false
);
create table if not exists public.space_design_jobs(
 id uuid primary key,
 user_id uuid not null references public.profiles(id),
 action text not null references public.space_design_tariffs(action),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 credits integer not null check(credits>0),
 state text not null check(state in ('reserved','claimed','captured','refunded','reconcile_required')),
 credit_period jsonb not null,
 quality_approved boolean not null default false,
 artifact_sha text check(artifact_sha ~ '^[a-f0-9]{64}$'),
 artifact_path text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(state <> 'captured' or (quality_approved and artifact_sha is not null and artifact_path is not null))
);
alter table public.space_design_tariffs enable row level security;
alter table public.space_design_jobs enable row level security;
revoke all on public.space_design_tariffs,public.space_design_jobs from public,anon,authenticated,service_role;
grant select on public.space_design_tariffs,public.space_design_jobs to service_role;
-- No active tariffs or direct wallet mutations until atomic RPC and rollback tests are reviewed.
-- Reuse existing studio-final-private bucket; never create a public delivery bucket.
commit;
