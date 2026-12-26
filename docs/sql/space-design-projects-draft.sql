begin;
create table if not exists public.space_design_projects(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id),
 title text not null check(length(btrim(title)) between 1 and 120),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(id,user_id)
);
create table if not exists public.space_design_views(
 id uuid primary key default gen_random_uuid(),project_id uuid not null,user_id uuid not null,
 label text not null check(length(btrim(label)) between 1 and 120),
 original_sha text not null check(original_sha ~ '^[a-f0-9]{64}$'),
 original_path text not null,
 created_at timestamptz not null default now(),
 foreign key(project_id,user_id) references public.space_design_projects(id,user_id),
 unique(id,user_id),
 check(original_path='space-design-input/'||user_id::text||'/'||project_id::text||'/'||original_sha)
);
create unique index if not exists space_design_jobs_owner_key on public.space_design_jobs(id,user_id);
create table if not exists public.space_design_project_outputs(
 job_id uuid primary key,user_id uuid not null,view_id uuid not null,
 tier text not null check(tier in ('economy','standard','luxury','ultra')),
 reference_job_id uuid,
 foreign key(job_id,user_id) references public.space_design_jobs(id,user_id),
 foreign key(view_id,user_id) references public.space_design_views(id,user_id),
 foreign key(reference_job_id,user_id) references public.space_design_jobs(id,user_id),
 check(reference_job_id is null or reference_job_id<>job_id)
);
create table if not exists public.space_design_attempts(
 job_id uuid not null references public.space_design_jobs(id),attempt integer not null check(attempt between 1 and 2),
 state text not null check(state in ('claimed','submitted','pending','confirmed_failed','quality_rejected','confirmed_success','unknown')),
 provider_task_id text,receipt_hash text check(receipt_hash ~ '^[a-f0-9]{64}$'),
 cost_micro_usd bigint check(cost_micro_usd>=0),created_at timestamptz not null default now(),
 primary key(job_id,attempt)
);
alter table public.space_design_projects enable row level security;
alter table public.space_design_views enable row level security;
alter table public.space_design_project_outputs enable row level security;
alter table public.space_design_attempts enable row level security;
revoke all on public.space_design_projects,public.space_design_views,public.space_design_project_outputs,public.space_design_attempts from public,anon,authenticated,service_role;
grant select on public.space_design_projects,public.space_design_views,public.space_design_project_outputs,public.space_design_attempts to service_role;
-- Mutations require reviewed owner-scoped RPCs; reference jobs must be checked for same project, tier and settled quality before dispatch.
commit;
