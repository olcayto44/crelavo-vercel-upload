-- Production foundation for video editing and subtitle preparation.
-- No fixture records, credit changes, paid provider dispatch or enabled tariffs.
-- The existing production asset/project tables are intentionally not modified.
create table public.studio_video_edit_proofs (
 asset_id uuid primary key references public.studio_assets(id) on delete cascade,
 project_id uuid not null,user_id uuid not null,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 duration_ms integer not null check(duration_ms between 1 and 7200000),
 width integer not null check(width between 1 and 7680),
 height integer not null check(height between 1 and 7680),
 bytes bigint not null check(bytes between 1 and 90000000),
 mime text not null check(mime='video/mp4'),
 proof_version integer not null check(proof_version=1),
 verified_at timestamptz not null default now(),
 foreign key(project_id,user_id) references public.studio_projects(id,user_id) on delete cascade
);
create table public.studio_subtitle_source_proofs (
 asset_id uuid primary key references public.studio_assets(id) on delete cascade,
 user_id uuid not null,project_id uuid not null,object_path text not null,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 bytes bigint not null check(bytes between 32 and 90000000),
 duration_ms integer not null check(duration_ms between 30501 and 600000),
 width integer not null check(width between 1 and 1920),
 height integer not null check(height between 1 and 1920),
 proof_version integer not null check(proof_version=1),verified_at timestamptz not null default now(),
 check(width*height<=2073600),
 check(split_part(object_path,'/',1)=user_id::text and split_part(object_path,'/',2)=project_id::text),
 foreign key(project_id,user_id) references public.studio_projects(id,user_id) on delete cascade
);
create table public.studio_subtitle_preparation_jobs (
 id uuid primary key,user_id uuid not null,project_id uuid not null,
 asset_id uuid not null references public.studio_assets(id) on delete restrict,
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 duration_ms integer not null check(duration_ms between 1 and 7200000),
 state text not null default 'queued' check(state in ('queued','preparing','prepared','review_required')),
 claim_token uuid,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(project_id,user_id) references public.studio_projects(id,user_id) on delete restrict,
 unique(user_id,project_id,asset_id,source_sha256)
);
create table public.studio_subtitle_preparation_chunks (
 job_id uuid not null references public.studio_subtitle_preparation_jobs(id) on delete cascade,
 chunk_index integer not null check(chunk_index between 0 and 119),
 offset_ms integer not null check(offset_ms between 0 and 7199999),
 duration_ms integer not null check(duration_ms between 1 and 600000),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 bytes integer not null check(bytes between 44 and 25000000),
 object_path text not null unique,primary key(job_id,chunk_index)
);
create table public.studio_video_edit_tariffs (
 id uuid primary key default gen_random_uuid(),version text not null check(version ~ '^[a-zA-Z0-9._-]{1,100}$'),
 operation text not null check(operation in ('enhance','upscale','subtitles','background','object')),
 model text not null,target text check(target in ('1080p','2k','4k')),
 micro_usd_per_second integer not null check(micro_usd_per_second between 1 and 100000000),
 credits_per_second integer not null check(credits_per_second between 1 and 100000),
 min_billable_seconds integer not null check(min_billable_seconds between 1 and 60),
 max_seconds integer not null check(max_seconds between 1 and 7200),
 enabled boolean not null default false constraint studio_video_edit_tariff_release_gate check(not enabled),
 evidence text not null check(length(trim(evidence))>0),created_at timestamptz not null default now(),
 check((operation in ('enhance','upscale') and target is not null) or (operation not in ('enhance','upscale') and target is null))
);
create table public.studio_video_edit_reservations (
 id uuid primary key,user_id uuid not null,project_id uuid not null,
 asset_id uuid not null references public.studio_assets(id) on delete restrict,
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 tariff_id uuid not null references public.studio_video_edit_tariffs(id) on delete restrict,tariff_version text not null,
 operation text not null check(operation in ('enhance','upscale','background')),target text,
 billable_seconds integer not null check(billable_seconds>0),credits integer not null check(credits>0),
 estimated_micro_usd bigint not null check(estimated_micro_usd>0),credit_period jsonb not null,
 state text not null default 'reserved' check(state in ('reserved','cancelled','settled','refunded','reconcile_required')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(project_id,user_id) references public.studio_projects(id,user_id) on delete restrict
);
create table public.studio_video_edit_attempts (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 state text not null check(state in ('claimed','submission_unknown','submitted','processing','completed_review','failed_review')),
 provider_task_id text unique check(provider_task_id is null or provider_task_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.studio_video_edit_cost_receipts (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 task_id text,actual_micro_usd bigint not null check(actual_micro_usd>=0),
 evidence text not null check(length(trim(evidence))>0),
 outcome text not null check(outcome in ('delivered','confirmed_failure')),recorded_at timestamptz not null default now()
);
create table public.studio_video_edit_artifacts (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 task_id text not null,sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),object_path text not null unique,
 bytes bigint not null check(bytes between 1 and 104857600),
 width integer not null check(width between 1 and 7680),height integer not null check(height between 1 and 7680),
 duration_ms integer not null check(duration_ms between 1 and 31000),
 mime text not null check(mime in ('video/mp4','video/webm')),proof_version integer not null check(proof_version=1),
 verified_at timestamptz not null default now()
);
create table public.studio_video_edit_releases (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 max_micro_usd bigint not null check(max_micro_usd>0),expires_at timestamptz not null,
 evidence text not null check(length(trim(evidence))>0)
);
create index studio_video_edit_proofs_project_owner_idx on public.studio_video_edit_proofs(project_id,user_id);
create index studio_subtitle_source_proofs_project_owner_idx on public.studio_subtitle_source_proofs(project_id,user_id);
create index studio_subtitle_preparation_jobs_project_owner_idx on public.studio_subtitle_preparation_jobs(project_id,user_id);
create index studio_subtitle_preparation_jobs_asset_idx on public.studio_subtitle_preparation_jobs(asset_id);
create index studio_subtitle_preparation_jobs_queue_idx on public.studio_subtitle_preparation_jobs(state,created_at,id);
create index studio_video_edit_reservations_owner_project_idx on public.studio_video_edit_reservations(project_id,user_id);
create index studio_video_edit_reservations_asset_idx on public.studio_video_edit_reservations(asset_id);
create index studio_video_edit_reservations_tariff_idx on public.studio_video_edit_reservations(tariff_id);
create index studio_video_edit_reservations_queue_idx on public.studio_video_edit_reservations(state,created_at,id);
-- Read-only foundation until reviewed production RPCs replace isolated test RPCs.
alter table public.studio_video_edit_proofs enable row level security;
revoke all on public.studio_video_edit_proofs from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_proofs to service_role;
alter table public.studio_subtitle_source_proofs enable row level security;
revoke all on public.studio_subtitle_source_proofs from public,anon,authenticated,service_role;
grant select on public.studio_subtitle_source_proofs to service_role;
alter table public.studio_subtitle_preparation_jobs enable row level security;
revoke all on public.studio_subtitle_preparation_jobs from public,anon,authenticated,service_role;
grant select on public.studio_subtitle_preparation_jobs to service_role;
alter table public.studio_subtitle_preparation_chunks enable row level security;
revoke all on public.studio_subtitle_preparation_chunks from public,anon,authenticated,service_role;
grant select on public.studio_subtitle_preparation_chunks to service_role;
alter table public.studio_video_edit_tariffs enable row level security;
revoke all on public.studio_video_edit_tariffs from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_tariffs to service_role;
alter table public.studio_video_edit_reservations enable row level security;
revoke all on public.studio_video_edit_reservations from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_reservations to service_role;
alter table public.studio_video_edit_attempts enable row level security;
revoke all on public.studio_video_edit_attempts from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_attempts to service_role;
alter table public.studio_video_edit_cost_receipts enable row level security;
revoke all on public.studio_video_edit_cost_receipts from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_cost_receipts to service_role;
alter table public.studio_video_edit_artifacts enable row level security;
revoke all on public.studio_video_edit_artifacts from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_artifacts to service_role;
alter table public.studio_video_edit_releases enable row level security;
revoke all on public.studio_video_edit_releases from public,anon,authenticated,service_role;
grant select on public.studio_video_edit_releases to service_role;
