begin;
create or replace function public.space_design_reserve_generation(p_user uuid,p_job uuid,p_hash text,p_view uuid,p_tier text,p_approved_credits integer,p_options jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.space_design_tariffs%rowtype; j public.space_design_jobs%rowtype; saved jsonb; result jsonb;
begin
 if p_options is null or jsonb_typeof(p_options)<>'object' or octet_length(p_options::text)>8192 or p_approved_credits is null or p_approved_credits<1 then raise exception 'invalid_generation_options';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job for update;
 if found then
 select options into saved from public.space_design_export_options where job_id=p_job;
 if j.user_id<>p_user or j.request_hash<>p_hash or j.action<>'generate' or j.credits<>p_approved_credits or saved is distinct from p_options then raise exception 'generation_conflict';end if;
 if not exists(select 1 from public.space_design_job_bindings where job_id=p_job and user_id=p_user and view_id=p_view and tier=p_tier and reference_job_id is null) then raise exception 'binding_conflict';end if;
 return jsonb_build_object('state',j.state,'credits',j.credits,'idempotent',true);
 end if;
 select * into t from public.space_design_tariffs where action='generate' and enabled for share;
 if not found or t.credits<>p_approved_credits then raise exception 'quote_changed';end if;
 result:=public.space_design_reserve_bound(p_user,p_job,p_hash,'generate',p_view,p_tier,null,1);
 if result->>'state'<>'reserved' or (result->>'credits')::integer<>p_approved_credits then raise exception 'reservation_mismatch';end if;
 insert into public.space_design_export_options(job_id,options) values(p_job,p_options);
 return result;
end $$;
revoke all on function public.space_design_reserve_generation(uuid,uuid,text,uuid,text,integer,jsonb) from public,anon,authenticated,service_role;
-- Grant only after migration, rollback, ownership and tariff tests.
commit;
