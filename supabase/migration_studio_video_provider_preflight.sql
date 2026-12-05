-- Read-only external provider diagnostics, separate from actual billing evidence.
create table public.studio_video_provider_preflight(
 suite text primary key check(suite='video-provider-readiness-v1'),
 state text not null default 'pending' check(state in ('pending','claimed','complete')),
 claimed_at timestamptz,
 completed_at timestamptz,
 result jsonb,
 check((state='pending' and claimed_at is null and completed_at is null and result is null) or
 (state='claimed' and claimed_at is not null and completed_at is null and result is null) or
 (state='complete' and claimed_at is not null and completed_at is not null and jsonb_typeof(result)='array'))
);
insert into public.studio_video_provider_preflight(suite) values('video-provider-readiness-v1');
alter table public.studio_video_provider_preflight enable row level security;
revoke all on public.studio_video_provider_preflight from public,anon,authenticated,service_role;
grant select on public.studio_video_provider_preflight to service_role;
grant update(state,claimed_at,completed_at,result) on public.studio_video_provider_preflight to service_role;
