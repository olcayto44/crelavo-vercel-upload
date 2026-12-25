begin;
create table if not exists public.space_design_export_options(
 job_id uuid primary key references public.space_design_jobs(id),
 options jsonb not null check(jsonb_typeof(options)='object' and octet_length(options::text)<=8192),
 created_at timestamptz not null default now()
);
alter table public.space_design_export_options enable row level security;
revoke all on public.space_design_export_options from public,anon,authenticated,service_role;
grant select on public.space_design_export_options to service_role;
create or replace function public.space_design_reserve_media_export(p_user uuid,p_job uuid,p_hash text,p_product text,p_view uuid,p_tier text,p_reference uuid,p_approved_credits integer,p_options jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.space_design_tariffs%rowtype; j public.space_design_jobs%rowtype; saved jsonb; result jsonb;
begin
 if p_user is null or p_job is null or p_reference is null or p_view is null or coalesce(p_product,'') not in ('presentation','transition','animation') or coalesce(p_approved_credits,0)<=0 or p_options is null or jsonb_typeof(p_options)<>'object' or octet_length(p_options::text)>8192 then raise exception 'invalid_export';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job for update;
 if found then
 select options into saved from public.space_design_export_options where job_id=p_job;
 if j.user_id is distinct from p_user or j.request_hash is distinct from p_hash or j.action is distinct from p_product or j.credits is distinct from p_approved_credits or saved is distinct from p_options then raise exception 'job_conflict';end if;
 else
 select * into t from public.space_design_tariffs where action=p_product and enabled for share;
 if not found or t.credits is distinct from p_approved_credits then raise exception 'quote_changed';end if;
 end if;
 if not exists(select 1 from public.space_design_project_outputs o join public.space_design_jobs s on s.id=o.job_id and s.user_id=o.user_id where o.job_id=p_reference and o.user_id=p_user and o.view_id=p_view and o.tier=p_tier and s.action='generate' and s.state='captured' and s.quality_approved) then raise exception 'source_mismatch';end if;
 result:=public.space_design_reserve_bound(p_user,p_job,p_hash,p_product,p_view,p_tier,p_reference);
 insert into public.space_design_export_options(job_id,options) values(p_job,p_options) on conflict(job_id) do nothing;
 return result;
end $$;
revoke all on function public.space_design_reserve_media_export(uuid,uuid,text,text,uuid,text,uuid,integer,jsonb) from public,anon,authenticated,service_role;
-- Activation requires validated action-specific options, verified logo ownership and fixed-duration pricing.
commit;
