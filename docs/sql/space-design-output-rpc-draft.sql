begin;
create or replace function public.space_design_register_output(p_user uuid,p_job uuid,p_view uuid,p_tier text,p_reference uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.space_design_jobs%rowtype; v public.space_design_views%rowtype; o public.space_design_project_outputs%rowtype;
begin
 if p_user is null or p_job is null or p_view is null or p_tier is null or p_tier not in ('economy','standard','luxury','ultra') then raise exception 'invalid_output';end if;
 select * into j from public.space_design_jobs where id=p_job and user_id=p_user for update;
 if not found or j.state<>'captured' or not j.quality_approved or j.artifact_path is null then raise exception 'unsettled_output';end if;
 select * into v from public.space_design_views where id=p_view and user_id=p_user;
 if not found then raise exception 'view_not_found';end if;
 if p_reference is not null and not exists(
 select 1 from public.space_design_project_outputs r join public.space_design_views rv on rv.id=r.view_id and rv.user_id=r.user_id join public.space_design_jobs rj on rj.id=r.job_id and rj.user_id=r.user_id
 where r.job_id=p_reference and r.user_id=p_user and rv.project_id=v.project_id and r.tier=p_tier and rj.state='captured' and rj.quality_approved and rj.action='generate'
 ) then raise exception 'invalid_reference';end if;
 insert into public.space_design_project_outputs(job_id,user_id,view_id,tier,reference_job_id) values(p_job,p_user,p_view,p_tier,p_reference) on conflict(job_id) do nothing;
 select * into o from public.space_design_project_outputs where job_id=p_job;
 if o.user_id is distinct from p_user or o.view_id is distinct from p_view or o.tier is distinct from p_tier or o.reference_job_id is distinct from p_reference then raise exception 'output_binding_conflict';end if;
 update public.space_design_projects set updated_at=now() where id=v.project_id and user_id=p_user;
 return jsonb_build_object('job_id',o.job_id,'view_id',o.view_id,'tier',o.tier);
end $$;
revoke all on function public.space_design_register_output(uuid,uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.space_design_register_output(uuid,uuid,uuid,text,uuid) to service_role;
-- Caller must supply the immutable project/view/tier binding from the trusted original job request, not client input.
commit;
