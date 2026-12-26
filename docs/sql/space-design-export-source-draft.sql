begin;
create or replace function public.space_design_export_source(p_user uuid,p_job uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare src public.space_design_jobs%rowtype;
begin
 select s.* into src
 from public.space_design_jobs j
 join public.space_design_job_bindings b on b.job_id=j.id and b.user_id=j.user_id
 join public.space_design_project_outputs o on o.job_id=b.reference_job_id and o.user_id=b.user_id and o.view_id=b.view_id and o.tier=b.tier
 join public.space_design_jobs s on s.id=o.job_id and s.user_id=o.user_id
 where j.id=p_job and j.user_id=p_user and j.state='claimed'
 and j.action in ('hd','2k','4k','presentation','transition','animation')
 and s.action='generate' and s.state='captured' and s.quality_approved and s.credits>0;
 if not found or src.artifact_sha is null or src.artifact_path is distinct from 'space-design/'||p_user::text||'/'||src.id::text||'/'||src.artifact_sha then raise exception 'source_unavailable';end if;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id where o.bucket_id='studio-final-private' and o.name=src.artifact_path and b.public=false) then raise exception 'source_unavailable';end if;
 return jsonb_build_object('sourceJobId',src.id,'sha',src.artifact_sha,'path',src.artifact_path);
end $$;
revoke all on function public.space_design_export_source(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.space_design_export_source(uuid,uuid) to service_role;
commit;
