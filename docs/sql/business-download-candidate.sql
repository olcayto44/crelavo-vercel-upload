
-- Read-only candidate selection for the private download pilot; never signs or delivers files.
create function public.business_download_candidate(p_user uuid,p_job uuid,p_kind text)
returns table(object_path text,sha256 text,byte_length bigint,payment_id text)
language plpgsql security invoker set search_path='' as $$
begin
 if p_user is null or p_job is null or p_kind is null or p_kind not in ('video','image') then raise exception 'download_not_available';end if;
 if p_kind='video' then
 return query select a.object_path,a.sha256,a.byte_length,t.payment_id
 from public.business_creative_video_jobs j
 join public.business_creative_video_artifacts a on a.job_id=j.id and a.user_id=j.user_id
 join public.business_creative_video_attempts k on k.job_id=j.id and k.provider_task_id=a.provider_task_id and k.state='terminal_review'
 join public.business_creative_terms t on t.id=j.term_id and t.user_id=j.user_id and t.status='active' and t.starts_at<=now() and t.ends_at>now()
 join public.business_creative_reservations r on r.id=j.reservation_id and r.user_id=j.user_id and r.status='consumed'
 join public.business_creative_periods w on w.id=r.period_id and w.term_id=j.term_id and w.user_id=j.user_id and w.period_index=j.period_index
 where j.id=p_job and j.user_id=p_user and j.state='delivered' and j.actual_micro_usd is not null and length(btrim(j.evidence_ref))>0 and r.images=0 and r.videos=1 and r.seconds=j.duration
 and not exists(select 1 from public.business_media_queue q where q.video_job_id=j.id);
 else
 return query select a.object_path,a.sha256,a.byte_length,t.payment_id
 from public.business_creative_image_jobs j
 join public.business_creative_image_artifacts a on a.job_id=j.id and a.user_id=j.user_id
 join public.business_creative_image_attempts k on k.job_id=j.id and k.provider_request_id=a.provider_request_id and k.state='artifact_review'
 join public.business_creative_terms t on t.id=j.term_id and t.user_id=j.user_id and t.status='active' and t.starts_at<=now() and t.ends_at>now()
 join public.business_creative_reservations r on r.id=j.reservation_id and r.user_id=j.user_id and r.status='consumed'
 join public.business_creative_periods w on w.id=r.period_id and w.term_id=j.term_id and w.user_id=j.user_id and w.period_index=j.period_index
 where j.id=p_job and j.user_id=p_user and j.state='settled' and j.actual_micro_usd is not null and length(btrim(j.evidence_ref))>0 and r.images=1 and r.videos=0 and r.seconds=0
 and not exists(select 1 from public.business_media_queue q where q.image_job_id=j.id);
 end if;
end $$;
revoke all on function public.business_download_candidate(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.business_download_candidate(uuid,uuid,text) to service_role;
