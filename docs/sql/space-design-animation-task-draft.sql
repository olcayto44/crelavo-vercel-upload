begin;
create table if not exists public.space_design_animation_tasks(
 job_id uuid primary key references public.space_design_jobs(id),
 payload_sha text not null check(payload_sha ~ '^[a-f0-9]{64}$'),
 provider_task_id text unique check(provider_task_id ~ '^[A-Za-z0-9_-]{1,200}$'),
 receipt_sha text check(receipt_sha ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 check((provider_task_id is null)=(receipt_sha is null))
);
alter table public.space_design_animation_tasks enable row level security;
revoke all on public.space_design_animation_tasks from public,anon,authenticated,service_role;
grant select on public.space_design_animation_tasks to service_role;
create or replace function public.space_design_animation_intent(p_user uuid,p_job uuid,p_payload text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.space_design_jobs where id=p_job and user_id=p_user and action='animation' and state='claimed' for update) then raise exception 'animation_not_claimed';end if;
 insert into public.space_design_animation_tasks(job_id,payload_sha) values(p_job,p_payload) on conflict(job_id) do nothing;
 return found;
end $$;
create or replace function public.space_design_animation_receipt(p_user uuid,p_job uuid,p_payload text,p_task text,p_receipt text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_task is null or p_receipt is null then raise exception 'invalid_receipt';end if;
 if not exists(select 1 from public.space_design_jobs where id=p_job and user_id=p_user and action='animation' and state in ('claimed','reconcile_required') for update) then raise exception 'animation_not_claimed';end if;
 update public.space_design_animation_tasks set provider_task_id=p_task,receipt_sha=p_receipt where job_id=p_job and payload_sha=p_payload and (provider_task_id is null or (provider_task_id=p_task and receipt_sha=p_receipt));
 if not found then raise exception 'receipt_conflict';end if;
end $$;
revoke all on function public.space_design_animation_intent(uuid,uuid,text),public.space_design_animation_receipt(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
-- A pre-existing intent without receipt is ambiguous: reconcile, never automatically resubmit.
commit;
