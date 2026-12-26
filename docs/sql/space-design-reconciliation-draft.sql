begin;
create table if not exists public.space_design_failure_evidence(
 job_id uuid primary key references public.space_design_jobs(id),
 receipt_hash text not null check(receipt_hash ~ '^[a-f0-9]{64}$'),
 outcome text not null check(outcome in ('confirmed_failed','confirmed_not_submitted')),
 verified_at timestamptz not null default now()
);
alter table public.space_design_failure_evidence enable row level security;
revoke all on public.space_design_failure_evidence from public,anon,authenticated,service_role;
create or replace function public.space_design_release_failed(p_user uuid,p_job uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.space_design_jobs%rowtype; w public.credit_balances%rowtype; period jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job for update;
 if not found or j.user_id is distinct from p_user or j.request_hash is distinct from p_hash then raise exception 'job_scope_invalid';end if;
 if j.state='refunded' then return jsonb_build_object('state','refunded','idempotent',true);end if;
 if j.state<>'reconcile_required' or not exists(select 1 from public.space_design_failure_evidence where job_id=p_job) then raise exception 'failure_not_verified';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved is null or w.balance is null or w.reserved<j.credits or w.balance<w.reserved then raise exception 'wallet_review';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if period is distinct from j.credit_period then raise exception 'wallet_period_review';end if;
 update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
 update public.space_design_jobs set state='refunded',updated_at=now() where id=p_job;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'space-design:'||p_job::text);
 return jsonb_build_object('state','refunded','released',j.credits);
end $$;
revoke all on function public.space_design_release_failed(uuid,uuid,text) from public,anon,authenticated,service_role;
-- No execution or evidence-write grants until trusted reconciliation worker is reviewed.
commit;
