begin;
create table if not exists public.space_design_animation_observations(
 job_id uuid primary key references public.space_design_animation_tasks(job_id),
 provider_state text not null check(provider_state in ('not_started','running','finished','failed')),
 receipt_sha text not null check(receipt_sha ~ '^[a-f0-9]{64}$'),
 reported_credits numeric check(reported_credits>=0 and reported_credits<=100000000),
 observed_at timestamptz not null default now()
);
alter table public.space_design_animation_observations enable row level security;
revoke all on public.space_design_animation_observations from public,anon,authenticated,service_role;
grant select on public.space_design_animation_observations to service_role;
create or replace function public.space_design_animation_observe(p_user uuid,p_job uuid,p_state text,p_receipt text,p_credits numeric)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_state not in ('not_started','running','finished','failed') or p_receipt is null or p_receipt !~ '^[a-f0-9]{64}$' then raise exception 'invalid_observation';end if;
 perform 1 from public.space_design_jobs j join public.space_design_animation_tasks t on t.job_id=j.id where j.id=p_job and j.user_id=p_user and j.action='animation' and j.state in ('claimed','reconcile_required') and t.provider_task_id is not null for update of j;
 if not found then raise exception 'animation_scope';end if;
 insert into public.space_design_animation_observations(job_id,provider_state,receipt_sha,reported_credits) values(p_job,p_state,p_receipt,p_credits)
 on conflict(job_id) do update set provider_state=excluded.provider_state,receipt_sha=excluded.receipt_sha,reported_credits=excluded.reported_credits,observed_at=now()
 where space_design_animation_observations.provider_state not in ('finished','failed') and not(space_design_animation_observations.provider_state='running' and excluded.provider_state='not_started');
 return true;
end $$;
revoke all on function public.space_design_animation_observe(uuid,uuid,text,text,numeric) from public,anon,authenticated,service_role;
commit;
