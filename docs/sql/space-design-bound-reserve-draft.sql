begin;
create or replace function public.space_design_reserve_bound(p_user uuid,p_job uuid,p_hash text,p_product text,p_view uuid,p_tier text,p_reference uuid default null,p_units integer default 1)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.space_design_views%rowtype; b public.space_design_job_bindings%rowtype; result jsonb;
begin
 if p_user is null or p_job is null or p_view is null or p_tier is null or p_tier not in ('economy','standard','luxury','ultra') then raise exception 'invalid_binding';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into v from public.space_design_views where id=p_view and user_id=p_user;
 if not found then raise exception 'view_not_found';end if;
 if p_reference is not null and not exists(select 1 from public.space_design_project_outputs o join public.space_design_views rv on rv.id=o.view_id and rv.user_id=o.user_id join public.space_design_jobs j on j.id=o.job_id and j.user_id=o.user_id where o.job_id=p_reference and o.user_id=p_user and rv.project_id=v.project_id and o.tier=p_tier and j.state='captured' and j.quality_approved and j.action='generate') then raise exception 'invalid_reference';end if;
 if p_product is distinct from 'generate' and p_reference is null then raise exception 'source_required';end if;
 result:=public.space_design_wallet_transition(p_user,p_job,'reserve',p_hash,p_product,null,p_units);
 select * into b from public.space_design_job_bindings where job_id=p_job;
 if found then
 if b.user_id is distinct from p_user or b.view_id is distinct from p_view or b.tier is distinct from p_tier or b.reference_job_id is distinct from p_reference then raise exception 'binding_conflict';end if;
 else
 if result->>'state'<>'reserved' or coalesce((result->>'idempotent')::boolean,false) then raise exception 'missing_original_binding';end if;
 insert into public.space_design_job_bindings(job_id,user_id,view_id,tier,reference_job_id) values(p_job,p_user,p_view,p_tier,p_reference);
 end if;
 if result->>'state'='reserved' then perform public.space_design_enqueue(p_user,p_job);end if;
 return result;
end $$;
revoke all on function public.space_design_reserve_bound(uuid,uuid,text,text,uuid,text,uuid,integer) from public,anon,authenticated,service_role;
-- Remains disabled until migration ownership and transaction rollback tests are verified.
commit;
