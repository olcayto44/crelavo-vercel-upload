
-- Test-only private artifact manifest. A verified byte upload is not payment or delivery approval.
create table public.business_creative_video_artifacts (
 job_id uuid primary key references public.business_creative_video_jobs(id) on delete restrict,
 user_id uuid not null references auth.users(id),
 provider_task_id text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 object_path text not null unique,
 byte_length bigint not null check(byte_length between 32 and 52428800),
 width integer not null, height integer not null,
 video_seconds numeric not null check(video_seconds between 4.5 and 30.5),
 audio_seconds numeric not null check(audio_seconds between 4.5 and 30.5),
 created_at timestamptz not null default now(),
 check((width,height) in ((1920,1080),(1080,1920),(1080,1080))),
 check(object_path=user_id::text||'/'||job_id::text||'/'||sha256||'.mp4')
);
alter table public.business_creative_video_artifacts enable row level security;
revoke all on public.business_creative_video_artifacts from public,anon,authenticated;
grant select,insert on public.business_creative_video_artifacts to service_role;
create function public.business_record_video_artifact(p_user uuid,p_job uuid,p_task text,p_sha text,p_bytes bigint,p_width integer,p_height integer,p_video numeric,p_audio numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_video_jobs%rowtype; a public.business_creative_video_artifacts%rowtype; path text;
begin
 if p_user is null or p_job is null or p_task is null or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and 52428800 or p_width is null or p_height is null or p_video is null or p_audio is null then raise exception 'invalid_artifact';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_video_jobs where id=p_job and user_id=p_user for update;
 if not found or j.state<>'reconciliation_required' then raise exception 'creative_artifact_job_unverified';end if;
 if not exists(select 1 from public.business_creative_video_attempts where job_id=p_job and provider_task_id=p_task and state='terminal_review') then raise exception 'creative_artifact_task_unverified';end if;
 if (j.aspect='16:9' and (p_width,p_height)<>(1920,1080)) or (j.aspect='9:16' and (p_width,p_height)<>(1080,1920)) or (j.aspect='1:1' and (p_width,p_height)<>(1080,1080)) or abs(p_video-j.duration)>0.5 or abs(p_audio-j.duration)>0.5 then raise exception 'creative_artifact_quality_mismatch';end if;
 path:=p_user::text||'/'||p_job::text||'/'||p_sha||'.mp4';
 select * into a from public.business_creative_video_artifacts where job_id=p_job;
 if found then
 if a.user_id<>p_user or a.provider_task_id<>p_task or a.sha256<>p_sha or a.byte_length<>p_bytes or a.width<>p_width or a.height<>p_height or a.video_seconds<>p_video or a.audio_seconds<>p_audio then raise exception 'creative_artifact_conflict';end if;
 return path;
 end if;
 insert into public.business_creative_video_artifacts(job_id,user_id,provider_task_id,sha256,object_path,byte_length,width,height,video_seconds,audio_seconds) values(p_job,p_user,p_task,p_sha,path,p_bytes,p_width,p_height,p_video,p_audio);
 return path;
end $$;
-- A legacy settlement caller cannot mark a video delivered without a recorded verified artifact.
create function public.business_require_video_artifact()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.state='delivered' and old.state is distinct from new.state and not exists(select 1 from public.business_creative_video_artifacts a join public.business_creative_video_attempts t on t.job_id=a.job_id and t.provider_task_id=a.provider_task_id and t.state='terminal_review' where a.job_id=new.id and a.user_id=new.user_id) then raise exception 'creative_delivery_artifact_required';end if;
 return new;
end $$;
create trigger business_verified_video_delivery before update of state on public.business_creative_video_jobs for each row execute function public.business_require_video_artifact();
revoke all on function public.business_record_video_artifact(uuid,uuid,text,text,bigint,integer,integer,numeric,numeric),public.business_require_video_artifact() from public,anon,authenticated;
grant execute on function public.business_record_video_artifact(uuid,uuid,text,text,bigint,integer,integer,numeric,numeric),public.business_require_video_artifact() to service_role;
