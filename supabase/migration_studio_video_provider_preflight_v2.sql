-- Preserve v1 evidence; add a separate read-only diagnostics run for edit endpoints.
alter table public.studio_video_provider_preflight drop constraint studio_video_provider_preflight_suite_check;
alter table public.studio_video_provider_preflight add constraint studio_video_provider_preflight_suite_check check(suite in ('video-provider-readiness-v1','video-provider-readiness-v2'));
insert into public.studio_video_provider_preflight(suite) values('video-provider-readiness-v2') on conflict do nothing;
