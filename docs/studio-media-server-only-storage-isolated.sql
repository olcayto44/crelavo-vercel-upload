-- Isolated server-only media result bucket: customer cannot read/write directly.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('studio-media-results-private','studio-media-results-private',false,50000000,array['video/mp4','audio/mpeg']);
create policy studio_media_results_server_only on storage.objects as restrictive for all to anon,authenticated
using(bucket_id <> 'studio-media-results-private') with check(bucket_id <> 'studio-media-results-private');
-- Isolated result registration, no payment or dispatch. Receipt must match a
-- previously accepted job. Worker verifies private bytes before calling.
create or replace function public.studio_media_record_verified_artifact(p_user uuid,p_job uuid,p_approval text,p_provider_id text,p_sha text,p_bytes bigint,p_mime text,p_duration_ms integer)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare j public.studio_media_rehearsal_jobs%rowtype; a public.studio_media_dispatch_attempts%rowtype; expected_mime text; path text;
begin
 select * into j from public.studio_media_rehearsal_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or j.state<>'claimed' or j.provider_request_id is distinct from p_provider_id or p_provider_id is null then return false;end if;
 select * into a from public.studio_media_dispatch_attempts where job_id=p_job for share;
 if not found or a.state<>'accepted' or a.provider_request_id is distinct from p_provider_id then return false;end if;
 expected_mime:=case when j.operation='narration' then 'audio/mpeg' else 'video/mp4' end;
 if p_mime is distinct from expected_mime or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and (case when expected_mime='audio/mpeg' then 15000000 else 50000000 end) or p_duration_ms is null or p_duration_ms not between 250 and 30000 then return false;end if;
 if j.identity_binding is not null and not exists(select 1 from public.studio_get_character_voice_binding(p_user,j.project_id,j.identity_binding,j.approval_hash)) then return false;end if;
 if not exists(select 1 from public.studio_projects where id=j.project_id and user_id=p_user) then return false;end if;
 path:=p_user::text||'/'||j.project_id::text||'/'||p_job::text||'/'||p_sha||(case when expected_mime='audio/mpeg' then '.mp3' else '.mp4' end);
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id where o.bucket_id='studio-media-results-private' and b.public=false and o.name=path and o.metadata->>'size'=p_bytes::text and o.metadata->>'mimetype'=p_mime) then return false;end if;
 update public.studio_media_rehearsal_jobs set state='artifact_review',artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_path=path where id=p_job;
 return true;
end; $fn$;
revoke all on function public.studio_media_record_verified_artifact(uuid,uuid,text,text,text,bigint,text,integer) from public,anon,authenticated;
grant execute on function public.studio_media_record_verified_artifact(uuid,uuid,text,text,text,bigint,text,integer) to service_role;
