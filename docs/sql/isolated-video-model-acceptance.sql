create table if not exists public.studio_video_model_acceptance (
 model text primary key check(model in ('wan22-turbo','runway-gen45')),
 state text not null check(state in ('pending','claimed','submitted','artifact_validated','review')),
 expires_at timestamptz not null,
 claimed_at timestamptz, request_id text, completed_at timestamptz, evidence jsonb,
 cap_micro_usd integer not null check(cap_micro_usd between 1 and 600000)
);
alter table public.studio_video_model_acceptance enable row level security;
revoke all on public.studio_video_model_acceptance from public,anon,authenticated,service_role;
grant select,update on public.studio_video_model_acceptance to service_role;
insert into public.studio_video_model_acceptance(model,state,expires_at,cap_micro_usd) values('wan22-turbo','pending',now()+interval '45 minutes',100000) on conflict(model) do nothing;