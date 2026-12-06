-- Isolated fixture only; independent from commercial quote and wallet ledgers.
do $$ begin
 if to_regclass('public.studio_video_isolated_acceptance_slots') is null or to_regclass('public.studio_video_scribe_long_pilot') is null then raise exception 'isolated_only'; end if;
 if (select count(*) from public.studio_video_isolated_acceptance_slots)<>2 or exists(select 1 from public.studio_video_isolated_acceptance_slots where dispatch_approved or user_id is null) or exists(select 1 from public.studio_video_customer_policy where enabled) or exists(select 1 from public.studio_video_edit_tariffs where enabled) or not exists(select 1 from public.studio_video_scribe_long_pilot where state='verified_technical') then raise exception 'isolated_gate'; end if;
end $$;
create table public.studio_video_semantic_highlight_pilot(
 id text primary key check(id='semantic-scribe-long-v1'),
 user_id uuid not null references auth.users(id),
 project_id uuid not null references public.studio_projects(id),
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 transcript_sha256 text not null check(transcript_sha256 ~ '^[a-f0-9]{64}$'),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 model text not null check(model='openai/gpt-4o-mini'),
 estimated_micro_usd integer not null check(estimated_micro_usd=20000),
 state text not null default 'claimed' check(state in ('claimed','submitted','processing','submission_unknown','billing_pending','technical_review','failed_review','verified_technical')),
 task_id uuid unique, receipt jsonb, output_proof jsonb,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(state in ('claimed','submission_unknown') or task_id is not null),
 check(state<>'verified_technical' or (receipt is not null and output_proof is not null))
);
alter table public.studio_video_semantic_highlight_pilot enable row level security;
revoke all on public.studio_video_semantic_highlight_pilot from public,anon,authenticated,service_role;
grant select,insert on public.studio_video_semantic_highlight_pilot to service_role;
grant update(state,task_id,receipt,output_proof,updated_at) on public.studio_video_semantic_highlight_pilot to service_role;