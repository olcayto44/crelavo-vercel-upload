-- Additive result delivery contract. Existing commercial gates stay closed.
begin;
alter table public.studio_video_edit_reservations drop constraint studio_video_edit_reservations_operation_check;
alter table public.studio_video_edit_reservations add constraint studio_video_edit_reservations_operation_check check (operation in ('upscale','enhance','background','object','subtitles'));
alter table public.studio_video_edit_artifacts drop constraint studio_video_edit_artifacts_mime_check;
alter table public.studio_video_edit_artifacts add constraint studio_video_edit_artifacts_mime_check check (mime in ('video/mp4','video/webm','application/x-subrip'));
create table if not exists public.studio_video_edit_delivery_reviews (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 operation text not null check(operation in ('enhance','background','object','subtitles')),
 task_id text not null check(task_id ~ '^[0-9a-fA-F-]{36}$'),
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 result_sha256 text not null check(result_sha256 ~ '^[a-f0-9]{64}$'),
 technical_verified boolean not null check(technical_verified),
 audio_preserved boolean not null check(audio_preserved),
 semantic_verified boolean not null check(semantic_verified),
 alpha_samples integer not null default 0 check(alpha_samples between 0 and 30),
 alpha_mixed integer not null default 0 check(alpha_mixed between 0 and alpha_samples),
 caption_count integer not null default 0 check(caption_count between 0 and 500),
 reviewed_at timestamptz not null default now(),
 check((operation='background' and alpha_samples>=3 and alpha_mixed*100>=alpha_samples*67 and caption_count=0)
 or (operation='subtitles' and caption_count>0 and alpha_samples=0)
 or (operation in ('enhance','object') and alpha_samples=0 and caption_count=0))
);
alter table public.studio_video_edit_delivery_reviews enable row level security;
revoke all on public.studio_video_edit_delivery_reviews from public,anon,authenticated,service_role;
grant select,insert on public.studio_video_edit_delivery_reviews to service_role;
drop policy if exists studio_special_edit_server_only on storage.objects;
create policy studio_special_edit_server_only on storage.objects as restrictive for all to anon,authenticated
using(bucket_id not in ('studio-video-edit-special-results','studio-video-edit-audio'))
with check(bucket_id not in ('studio-video-edit-special-results','studio-video-edit-audio'));
-- Do not grant reserve/claim/settle or turn on any tariffs. No wallet mutation.
commit;