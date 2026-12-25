begin;
create table if not exists public.space_design_job_bindings(
 job_id uuid primary key,user_id uuid not null,view_id uuid not null,
 tier text not null check(tier in ('economy','standard','luxury','ultra')),
 reference_job_id uuid,
 foreign key(job_id,user_id) references public.space_design_jobs(id,user_id),
 foreign key(view_id,user_id) references public.space_design_views(id,user_id),
 foreign key(reference_job_id,user_id) references public.space_design_jobs(id,user_id),
 check(reference_job_id is null or reference_job_id<>job_id)
);
alter table public.space_design_job_bindings enable row level security;
revoke all on public.space_design_job_bindings from public,anon,authenticated,service_role;
create or replace function public.space_design_publish_bound_output(p_user uuid,p_job uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.space_design_job_bindings%rowtype;
begin
 select * into b from public.space_design_job_bindings where job_id=p_job and user_id=p_user;
 if not found then raise exception 'binding_missing';end if;
 return public.space_design_register_output(b.user_id,b.job_id,b.view_id,b.tier,b.reference_job_id);
end $$;
revoke all on function public.space_design_publish_bound_output(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.space_design_publish_bound_output(uuid,uuid) to service_role;
-- Binding insertion must be part of the atomic reserve transaction before dispatch.
commit;
