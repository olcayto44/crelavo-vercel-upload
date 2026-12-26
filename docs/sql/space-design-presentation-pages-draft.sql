begin;
create or replace function public.space_design_presentation_pages(p_user uuid,p_job uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare manifest jsonb; b public.space_design_job_bindings%rowtype; project uuid; result jsonb; n integer;
begin
 select x.* into b from public.space_design_job_bindings x join public.space_design_jobs j on j.id=x.job_id where x.job_id=p_job and x.user_id=p_user and j.user_id=p_user and j.action='presentation' and j.state='claimed';
 if not found then raise exception 'presentation_not_claimed';end if;
 select project_id into project from public.space_design_views where id=b.view_id and user_id=p_user;
 select options->'sourceJobIds' into manifest from public.space_design_export_options where job_id=p_job;
 if manifest is null then manifest:=jsonb_build_array(b.reference_job_id);end if;
 if jsonb_typeof(manifest)<>'array' then raise exception 'invalid_manifest';end if;
 n:=jsonb_array_length(manifest);
 if n<1 or n>24 then raise exception 'invalid_page_count';end if;
 select jsonb_agg(jsonb_build_object('sourceJobId',j.id,'designSha',j.artifact_sha,'designPath',j.artifact_path,'originalSha',v.original_sha,'originalPath',v.original_path,'label',v.label,'projectId',v.project_id) order by m.ord) into result
 from jsonb_array_elements_text(manifest) with ordinality m(id,ord)
 join public.space_design_project_outputs o on o.job_id=m.id::uuid and o.user_id=p_user and o.tier=b.tier
 join public.space_design_jobs j on j.id=o.job_id and j.user_id=p_user and j.action='generate' and j.state='captured' and j.quality_approved
 join public.space_design_views v on v.id=o.view_id and v.user_id=p_user and v.project_id=project;
 if result is null or jsonb_array_length(result)<>n or (select count(distinct value) from jsonb_array_elements_text(manifest))<>n or not (manifest ? b.reference_job_id::text) then raise exception 'invalid_presentation_sources';end if;
 return result;
end $$;
revoke all on function public.space_design_presentation_pages(uuid,uuid) from public,anon,authenticated,service_role;
-- Enable after reservation validates the same manifest and page-count tariff.
commit;
