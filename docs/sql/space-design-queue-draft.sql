begin;
create table if not exists public.space_design_queue(
 job_id uuid primary key references public.space_design_jobs(id),
 created_at timestamptz not null default now(),
 lease_token uuid,
 leased_until timestamptz,
 check ((lease_token is null)=(leased_until is null))
);
alter table public.space_design_queue enable row level security;
revoke all on public.space_design_queue from public,anon,authenticated,service_role;
create or replace function public.space_design_enqueue(p_user uuid,p_job uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.space_design_jobs j join public.space_design_job_bindings b on b.job_id=j.id and b.user_id=j.user_id where j.id=p_job and j.user_id=p_user and j.state='reserved') then raise exception 'queue_denied';end if;
 insert into public.space_design_queue(job_id) values(p_job) on conflict do nothing;
end $$;
create or replace function public.space_design_lease_next(p_token uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare chosen uuid; j public.space_design_jobs%rowtype;
begin
 if p_token is null then raise exception 'invalid_lease';end if;
 select q.job_id into chosen from public.space_design_queue q join public.space_design_jobs s on s.id=q.job_id join public.space_design_tariffs t on t.action=s.action and t.enabled where s.state='reserved' and (q.leased_until is null or q.leased_until<now()) order by q.created_at,q.job_id limit 1 for update of q skip locked;
 if not found then return null;end if;
 update public.space_design_queue set lease_token=p_token,leased_until=now()+interval '2 minutes' where job_id=chosen;
 select * into j from public.space_design_jobs where id=chosen;
 return jsonb_build_object('jobId',j.id,'userId',j.user_id,'requestHash',j.request_hash,'action',j.action,'leaseToken',p_token);
end $$;
revoke all on function public.space_design_enqueue(uuid,uuid),public.space_design_lease_next(uuid) from public,anon,authenticated,service_role;
-- Disabled pending atomic reserve/enqueue and lease-aware claim integration.
-- Claimed jobs are never automatically leased again; reconcile provider evidence first.
commit;
