-- Synthetic queue hardening, test database only. No provider or real wallet operations.
begin;
create function public.model_rehearsal_claim_target(p_user uuid,p_job uuid default null)
returns public.model_rehearsal_runs language plpgsql security invoker set search_path='' as $$
declare r public.model_rehearsal_runs;
begin
 perform pg_advisory_xact_lock(hashtextextended('model-rehearsal:'||p_user::text,0));
 -- Stale attempts are ambiguous; never retry or release their reservation automatically.
 update public.model_rehearsal_runs set state='reconcile_required',updated_at=now()
 where user_id=p_user and state='running' and updated_at<now()-interval '10 minutes';
 if exists(select 1 from public.model_rehearsal_runs where user_id=p_user and state in ('running','reconcile_required')) then return null;end if;
 select * into r from public.model_rehearsal_runs where user_id=p_user and state='queued' and (p_job is null or job_id=p_job) order by created_at,job_id for update skip locked limit 1;
 if not found then return null;end if;
 update public.model_rehearsal_runs set state='running',progress=25,updated_at=now() where job_id=r.job_id returning * into r;
 return r;
end $$;
create or replace function public.model_rehearsal_claim(p_user uuid)
returns public.model_rehearsal_runs language sql security invoker set search_path='' as $$
 select public.model_rehearsal_claim_target(p_user,null);
$$;
create function public.model_rehearsal_cancel_queued(p_user uuid,p_job uuid)
returns public.model_rehearsal_runs language plpgsql security invoker set search_path='' as $$
declare r public.model_rehearsal_runs;
begin
 perform pg_advisory_xact_lock(hashtextextended('model-rehearsal:'||p_user::text,0));
 select * into r from public.model_rehearsal_runs where user_id=p_user and job_id=p_job for update;
 if not found then raise exception 'missing_run';end if;
 if r.state='failed' and r.progress=0 and r.reservation_state='released' then return r;end if;
 if r.state<>'queued' or r.reservation_state<>'reserved' then raise exception 'not_cancellable';end if;
 if exists(select 1 from storage.objects where bucket_id='model-rehearsal-delivery' and name=p_user::text||'/'||p_job::text||'/rehearsal.mp4') then raise exception 'unexpected_delivery';end if;
 update public.model_rehearsal_wallets set reserved=reserved-r.test_credits where user_id=p_user and reserved>=r.test_credits;
 if not found then raise exception 'test_wallet_mismatch';end if;
 update public.model_rehearsal_runs set state='failed',reservation_state='released',progress=0,updated_at=now() where job_id=p_job returning * into r;
 return r;
end $$;
revoke all on function public.model_rehearsal_claim_target(uuid,uuid),public.model_rehearsal_cancel_queued(uuid,uuid),public.model_rehearsal_claim(uuid) from public,anon,authenticated;
grant execute on function public.model_rehearsal_claim_target(uuid,uuid),public.model_rehearsal_cancel_queued(uuid,uuid),public.model_rehearsal_claim(uuid) to service_role;
commit;