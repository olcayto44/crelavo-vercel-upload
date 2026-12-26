begin;
create or replace function public.space_design_export_original(p_user uuid,p_job uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.space_design_views%rowtype;
begin
 select a.* into v from public.space_design_jobs j
 join public.space_design_job_bindings b on b.job_id=j.id and b.user_id=j.user_id
 join public.space_design_views a on a.id=b.view_id and a.user_id=b.user_id
 where j.id=p_job and j.user_id=p_user and j.state='claimed'
 and j.action in ('hd','2k','4k','presentation','transition','animation');
 if not found or v.original_path is distinct from 'space-design-input/'||p_user::text||'/'||v.project_id::text||'/'||v.original_sha then raise exception 'original_unavailable';end if;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id where o.bucket_id='studio-final-private' and o.name=v.original_path and b.public=false) then raise exception 'original_unavailable';end if;
 return jsonb_build_object('projectId',v.project_id,'sha',v.original_sha,'path',v.original_path,'label',v.label);
end $$;
revoke all on function public.space_design_export_original(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.space_design_export_original(uuid,uuid) to service_role;
commit;
