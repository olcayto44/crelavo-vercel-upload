begin;
create or replace function public.space_design_reserve_approved_export(p_user uuid,p_job uuid,p_hash text,p_product text,p_view uuid,p_tier text,p_reference uuid,p_approved_credits integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.space_design_tariffs%rowtype; j public.space_design_jobs%rowtype;
begin
 if p_user is null or p_job is null or p_reference is null or p_view is null or coalesce(p_product,'') not in ('hd','2k','4k') or p_approved_credits is null or p_approved_credits<=0 then raise exception 'invalid_export';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job for update;
 if found then
 if j.user_id is distinct from p_user or j.request_hash is distinct from p_hash or j.action is distinct from p_product or j.credits is distinct from p_approved_credits then raise exception 'job_conflict';end if;
 else
 select * into t from public.space_design_tariffs where action=p_product and enabled for share;
 if not found or t.credits is distinct from p_approved_credits then raise exception 'quote_changed';end if;
 end if;
 if not exists(select 1 from public.space_design_project_outputs o join public.space_design_jobs s on s.id=o.job_id and s.user_id=o.user_id where o.job_id=p_reference and o.user_id=p_user and o.view_id=p_view and o.tier=p_tier and s.action='generate' and s.state='captured' and s.quality_approved) then raise exception 'source_mismatch';end if;
 return public.space_design_reserve_bound(p_user,p_job,p_hash,p_product,p_view,p_tier,p_reference);
end $$;
revoke all on function public.space_design_reserve_approved_export(uuid,uuid,text,text,uuid,text,uuid,integer) from public,anon,authenticated,service_role;
-- Enable only after atomic reserve/queue and replay tests pass.
commit;
