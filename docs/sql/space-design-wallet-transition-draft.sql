begin;
create or replace function public.space_design_wallet_transition(p_user uuid,p_job uuid,p_action text,p_hash text,p_product text default null,p_sha text default null,p_units integer default 1)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.space_design_jobs%rowtype; w public.credit_balances%rowtype; t public.space_design_tariffs%rowtype; period jsonb; exists_job boolean; n integer; k integer; artifact text; charge bigint;
begin
 if p_user is null or p_job is null or coalesce(p_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_action,'') not in ('reserve','claim','capture','refund','reconcile') then raise exception 'invalid_scope'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job for update; exists_job:=found;
 if exists_job and (j.user_id<>p_user or j.request_hash<>p_hash) then raise exception 'job_conflict'; end if;
 if exists_job and p_action='reserve' then
 if j.action is distinct from p_product then raise exception 'job_conflict'; end if;
 return jsonb_build_object('state',j.state,'credits',j.credits,'idempotent',true); end if;
 if not exists_job and p_action<>'reserve' then raise exception 'job_missing'; end if;
 if exists_job and j.state in ('captured','refunded') then
 if (p_action='capture' and j.state='captured' and j.artifact_sha=p_sha) or (p_action='refund' and j.state='refunded') then return jsonb_build_object('state',j.state,'idempotent',true); end if;
 raise exception 'terminal_conflict'; end if;
 if p_action='reserve' then
 select * into t from public.space_design_tariffs where action=p_product and enabled for share;
 if not found then raise exception 'tariff_disabled'; end if;
 elsif p_action='claim' then
 if j.state<>'reserved' then raise exception 'claim_denied'; end if;
 select * into t from public.space_design_tariffs where action=j.action and enabled for share;
 if not found then raise exception 'tariff_disabled'; end if;
 elsif p_action='capture' then
 if j.state<>'claimed' or not j.quality_approved or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' then raise exception 'capture_denied'; end if;
 if not exists(select 1 from public.space_design_quality_evidence e where e.job_id=p_job and e.artifact_sha=p_sha) then raise exception 'artifact_quality_evidence_missing'; end if;
 artifact:='space-design/'||p_user::text||'/'||p_job::text||'/'||p_sha;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-final-private' and o.name=artifact) then raise exception 'private_artifact_missing'; end if;
 elsif p_action='refund' then
 if j.state<>'reserved' then raise exception 'claimed_job_requires_reconciliation'; end if;
 elsif p_action='reconcile' then
 if j.state<>'claimed' then raise exception 'reconcile_denied'; end if;
 update public.space_design_jobs set state='reconcile_required',updated_at=now() where id=p_job;
 return jsonb_build_object('state','reconcile_required');
 end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.balance is null or w.reserved is null or w.reserved<0 or w.balance<w.reserved or w.current_subscription_credits is null or w.rolled_over_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.bonus_credits+w.topup_credits then raise exception 'wallet_review'; end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action in ('reserve','claim','capture') and ((w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at<=now() and w.topup_credits>0)) then raise exception 'credit_expired'; end if;
 if p_action='reserve' then
 if p_units is null or p_units<1 or p_units>24 or (p_product<>'presentation' and p_units<>1) then raise exception 'invalid_units';end if;
 charge:=t.credits::bigint*p_units;
 if charge>2147483647 then raise exception 'invalid_charge';end if;
 if w.balance-w.reserved<charge then raise exception 'insufficient_credits'; end if;
 insert into public.space_design_jobs(id,user_id,action,request_hash,credits,state,credit_period) values(p_job,p_user,p_product,p_hash,charge,'reserved',period);
 update public.credit_balances set reserved=reserved+charge,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',charge,'space-design:'||p_job::text);
 return jsonb_build_object('state','reserved','credits',charge);
 end if;
 if w.reserved<j.credits or j.credit_period is distinct from period then raise exception 'wallet_period_review'; end if;
 if p_action='claim' then update public.space_design_jobs set state='claimed',updated_at=now() where id=p_job; return jsonb_build_object('state','claimed'); end if;
 if p_action='refund' then
 update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
 update public.space_design_jobs set state='refunded',updated_at=now() where id=p_job;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'space-design:'||p_job::text);
 return jsonb_build_object('state','refunded');
 end if;
 n:=j.credits;k:=least(n,w.rolled_over_credits);w.rolled_over_credits:=w.rolled_over_credits-k;n:=n-k;k:=least(n,w.current_subscription_credits);w.current_subscription_credits:=w.current_subscription_credits-k;n:=n-k;k:=least(n,w.bonus_credits);w.bonus_credits:=w.bonus_credits-k;n:=n-k;k:=least(n,w.topup_credits);w.topup_credits:=w.topup_credits-k;n:=n-k;
 if n<>0 then raise exception 'wallet_review'; end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 update public.space_design_jobs set state='captured',artifact_sha=p_sha,artifact_path=artifact,updated_at=now() where id=p_job;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'space-design:'||p_job::text);
 return jsonb_build_object('state','captured','credits',j.credits);
end $$;
revoke all on function public.space_design_wallet_transition(uuid,uuid,text,text,text,text,integer) from public,anon,authenticated,service_role;
-- Intentionally no execute grant until worker evidence, reconciliation and rollback tests are implemented.
commit;
