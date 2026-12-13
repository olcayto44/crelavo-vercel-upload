create table public.studio_influencer_training_drafts(
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 80),
 subject text not null check(subject in ('original_fictional_adult','self_adult','consenting_adult')),
 reference_ids uuid[] not null check(cardinality(reference_ids)=10),
 reference_proofs jsonb,
 state text not null default 'preparing' check(state in ('preparing','prepared','review','deleted')),
 archive_path text,
 archive_sha text,
 archive_bytes integer,
 trigger_phrase text not null check(trigger_phrase ~ '^crlv[a-f0-9]{16}$'),
 training_steps integer not null default 1000 check(training_steps=1000),
 cap_micro_usd integer not null default 2400000 check(cap_micro_usd=2400000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((state='prepared' and reference_proofs is not null and jsonb_array_length(reference_proofs)=10 and archive_path=user_id::text||'/influencer-training/'||id::text||'/dataset.zip' and archive_sha ~ '^[a-f0-9]{64}$' and archive_bytes between 10000 and 21000000 and archive_path is not null and archive_sha is not null and archive_bytes is not null) or (state<>'prepared' and archive_path is null and archive_sha is null and archive_bytes is null and reference_proofs is null))
);
create unique index studio_influencer_training_one_draft on public.studio_influencer_training_drafts(user_id) where state in ('preparing','prepared','review');
alter table public.studio_influencer_training_drafts enable row level security;
revoke all on public.studio_influencer_training_drafts from public,anon,authenticated;
grant select,insert,update,delete on public.studio_influencer_training_drafts to service_role;
