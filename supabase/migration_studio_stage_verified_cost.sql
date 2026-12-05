-- Production stage accounting: immutable independent usage evidence, fail-closed settlement.
-- No active tariff or evidence rows are inserted. Provider dispatch remains separately disabled.
do $guard$ begin
 if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='studio_stage_finish' and md5(pg_get_functiondef(p.oid))='a28c7aa84f62212d232b0c72d7a86c46') then raise exception 'stage_finish_version_changed'; end if;
end $guard$;
create table public.studio_stage_cost_tariffs (
 version text not null check(version ~ '^[A-Za-z0-9._-]{1,64}$'),
 operation text not null check(operation in ('image_generate','image_edit')),
 provider text not null check(provider in ('minimax','stability')),
 model text not null check(length(model) between 1 and 100),
 credits integer not null check(credits between 1 and 100000),
 max_micro_usd bigint not null check(max_micro_usd between 1 and 100000000),
 approved_at timestamptz not null default now(),
 primary key(version,operation,provider,model)
);
create table public.studio_stage_verified_costs (
 job_id uuid not null, ordinal integer not null, user_id uuid not null references auth.users(id),
 claim_token uuid not null, plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 provider text not null check(provider in ('minimax','stability')),
 model text not null check(length(model) between 1 and 100),
 provider_request_id text not null check(provider_request_id ~ '^[A-Za-z0-9_-]{8,160}$'),
 artifact_sha256 text not null check(artifact_sha256 ~ '^[a-f0-9]{64}$'),
 evidence_ref text not null check(length(evidence_ref) between 8 and 160),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 source text not null check(source in ('reviewed_provider_invoice','reviewed_provider_usage')),
 actual_micro_usd bigint not null check(actual_micro_usd between 0 and 100000000),
 recorded_at timestamptz not null default now(),
 primary key(job_id,ordinal), foreign key(job_id,ordinal) references public.studio_stage_steps(job_id,ordinal),
 unique(provider,provider_request_id), unique(provider,evidence_ref)
);
alter table public.studio_stage_cost_tariffs enable row level security;
alter table public.studio_stage_verified_costs enable row level security;
revoke all on public.studio_stage_cost_tariffs, public.studio_stage_verified_costs from public,anon,authenticated,service_role;
grant select,insert on public.studio_stage_cost_tariffs,public.studio_stage_verified_costs to service_role;
CREATE OR REPLACE FUNCTION public.studio_stage_finish(p_user uuid, p_job uuid, p_ordinal integer, p_token uuid, p_outcome text, p_receipt jsonb, p_artifact text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare j studio_stage_jobs%rowtype;s studio_stage_steps%rowtype;w credit_balances%rowtype;leftover integer;r integer;c integer;b integer;t integer;take integer;next_cost integer;available integer;next_state text;
begin
 select * into j from studio_stage_jobs where id=p_job and user_id=p_user for update;
 if not found then raise exception 'stage_job_not_found';end if;
 select * into s from studio_stage_steps where job_id=p_job and ordinal=p_ordinal for update;
 if not found or s.claim_token is distinct from p_token or p_token is null then raise exception 'stage_claim_mismatch';end if;
 if s.state='ready' then return jsonb_build_object('state',j.state,'idempotent',true);end if;
 if s.state<>'claimed' or j.state<>'running' then return jsonb_build_object('state',j.state,'idempotent',true);end if;
 if p_outcome not in ('ready','uncertain','not_dispatched','rejected_no_output') then raise exception 'stage_outcome_invalid';end if;
 if p_outcome in ('uncertain','rejected_no_output') then
  update studio_stage_steps set state='reconcile_required',error_code=left(coalesce(p_code,'provider_outcome_unconfirmed'),100) where job_id=p_job and ordinal=p_ordinal;
  update studio_stage_jobs set state='reconcile_required',updated_at=now() where id=p_job;
  return jsonb_build_object('state','reconcile_required');
 end if;
 select * into w from credit_balances where user_id=p_user for update;
 if not found or w.reserved<s.credits or w.balance<w.reserved or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now()) or (w.topup_credits>0 and w.topup_expires_at is not null and w.topup_expires_at<=now()) or (s.credit_period->'billing' is distinct from to_jsonb(w.billing_cycle_ends_at) and not (s.credit_period->>'billing' is null and w.billing_cycle_ends_at is null))
 or (s.credit_period->'rollover' is distinct from to_jsonb(w.last_rollover_at) and not (s.credit_period->>'rollover' is null and w.last_rollover_at is null))
 or (s.credit_period->>'topup' is not null and (w.topup_expires_at is null or w.topup_expires_at<(s.credit_period->>'topup')::timestamptz))
 or w.balance<>w.current_subscription_credits+w.rolled_over_credits+w.topup_credits+w.bonus_credits then
  update studio_stage_steps set state='reconcile_required',error_code='wallet_or_credit_period_changed',receipt=p_receipt,artifact_base64=p_artifact where job_id=p_job and ordinal=p_ordinal;
  update studio_stage_jobs set state='reconcile_required',updated_at=now() where id=p_job;
  return jsonb_build_object('state','reconcile_required');
 end if;
 if p_outcome='rejected_no_output' then
  if p_code is null or p_code !~ '^(minimax|stability)_http_(400|401|402|403|413|422)$' then raise exception 'rejection_evidence_required';end if;
  update credit_balances set reserved=reserved-s.credits,updated_at=now() where user_id=p_user;
  update studio_stage_steps set state='failed',error_code=p_code,completed_at=now() where job_id=p_job and ordinal=p_ordinal;
  update studio_stage_jobs set state='failed',auto_resume=false,updated_at=now() where id=p_job;
  return jsonb_build_object('state','failed','released',s.credits,'spent',j.spent_credits);
 end if;
 if p_outcome='not_dispatched' then
  update credit_balances set reserved=reserved-s.credits,updated_at=now() where user_id=p_user;
  update studio_stage_steps set state='pending',claim_token=null,credit_period=null,claimed_at=null,error_code=left(coalesce(p_code,'not_dispatched'),100) where job_id=p_job and ordinal=p_ordinal;
  update studio_stage_jobs set state='queued',auto_resume=false,updated_at=now() where id=p_job;
  return jsonb_build_object('state','queued','released',s.credits);
 end if;
 -- Durable receipt + verified artifact are mandatory; API checks bytes with sharp and hash.
 if p_receipt is null or jsonb_typeof(p_receipt)<>'object' or coalesce(p_receipt->>'sha256','') !~ '^[a-f0-9]{64}$' or coalesce(p_receipt->>'providerRequestId','') !~ '^[A-Za-z0-9_-]{8,160}$' or p_artifact is null or length(p_artifact) not between 16 and 2800000 then raise exception 'stage_verified_artifact_required';end if;

 -- Production cost proof must be independent of the generation receipt.
 if coalesce(p_receipt->>'deliverySha256','') !~ '^[a-f0-9]{64}
 take:=least(r,leftover);r:=r-take;leftover:=leftover-take;
 take:=least(c,leftover);c:=c-take;leftover:=leftover-take;
 take:=least(b,leftover);b:=b-take;leftover:=leftover-take;
 take:=least(t,leftover);t:=t-take;leftover:=leftover-take;
 if leftover<>0 or least(r,c,b,t)<0 then raise exception 'stage_wallet_bucket_mismatch';end if;
 update credit_balances set balance=balance-s.credits,reserved=reserved-s.credits,rolled_over_credits=r,current_subscription_credits=c,bonus_credits=b,topup_credits=t,updated_at=now() where user_id=p_user;
 update studio_stage_steps set state='ready',receipt=p_receipt,artifact_base64=p_artifact,completed_at=now(),error_code=null where job_id=p_job and ordinal=p_ordinal;
 insert into credit_events(user_id,type,amount,note) values(p_user,'spend',s.credits,'studio-stage:'||p_job::text||':'||p_ordinal::text);
 select credits into next_cost from studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1;
 available:=w.balance-w.reserved;
 next_state:=case when next_cost is null then 'ready' when available<next_cost then 'paused_credits' else 'queued' end;
 update studio_stage_jobs set state=next_state,spent_credits=spent_credits+s.credits,updated_at=now() where id=p_job;
 return jsonb_build_object('state',next_state,'available',available,'required',coalesce(next_cost,0),'spent',j.spent_credits+s.credits,'remaining',j.total_credits-j.spent_credits-s.credits);
end $function$
 or p_receipt->>'deliverySha256' is distinct from encode(sha256(decode(p_artifact,'base64')),'hex')
 or coalesce(p_receipt->>'tariffVersion','')<>j.tariff_version
 or not exists (
  select 1 from public.studio_stage_verified_costs e
  join public.studio_stage_cost_tariffs t on t.version=j.tariff_version and t.operation=s.operation and t.provider=e.provider and t.model=e.model and t.credits=s.credits
  where e.job_id=j.id and e.ordinal=s.ordinal and e.user_id=j.user_id and e.claim_token=s.claim_token and e.plan_hash=j.plan_hash
  and e.provider=p_receipt->>'provider' and e.model=p_receipt->>'model' and e.provider_request_id=p_receipt->>'providerRequestId'
  and e.artifact_sha256=p_receipt->>'deliverySha256' and e.actual_micro_usd<=t.max_micro_usd
 ) then
  update public.studio_stage_steps set state='reconcile_required',error_code='provider_cost_evidence_required',receipt=p_receipt,artifact_base64=p_artifact where job_id=p_job and ordinal=p_ordinal;
  update public.studio_stage_jobs set state='reconcile_required',updated_at=now() where id=p_job;
  return jsonb_build_object('state','reconcile_required','code','provider_cost_evidence_required');
 end if;
 leftover:=s.credits;r:=w.rolled_over_credits;c:=w.current_subscription_credits;b:=w.bonus_credits;t:=w.topup_credits;
 take:=least(r,leftover);r:=r-take;leftover:=leftover-take;
 take:=least(c,leftover);c:=c-take;leftover:=leftover-take;
 take:=least(b,leftover);b:=b-take;leftover:=leftover-take;
 take:=least(t,leftover);t:=t-take;leftover:=leftover-take;
 if leftover<>0 or least(r,c,b,t)<0 then raise exception 'stage_wallet_bucket_mismatch';end if;
 update credit_balances set balance=balance-s.credits,reserved=reserved-s.credits,rolled_over_credits=r,current_subscription_credits=c,bonus_credits=b,topup_credits=t,updated_at=now() where user_id=p_user;
 update studio_stage_steps set state='ready',receipt=p_receipt,artifact_base64=p_artifact,completed_at=now(),error_code=null where job_id=p_job and ordinal=p_ordinal;
 insert into credit_events(user_id,type,amount,note) values(p_user,'spend',s.credits,'studio-stage:'||p_job::text||':'||p_ordinal::text);
 select credits into next_cost from studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1;
 available:=w.balance-w.reserved;
 next_state:=case when next_cost is null then 'ready' when available<next_cost then 'paused_credits' else 'queued' end;
 update studio_stage_jobs set state=next_state,spent_credits=spent_credits+s.credits,updated_at=now() where id=p_job;
 return jsonb_build_object('state',next_state,'available',available,'required',coalesce(next_cost,0),'spent',j.spent_credits+s.credits,'remaining',j.total_credits-j.spent_credits-s.credits);
end $function$;
revoke all on function public.studio_stage_finish(uuid,uuid,integer,uuid,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.studio_stage_finish(uuid,uuid,integer,uuid,text,jsonb,text,text) to service_role;
create function public.studio_stage_reconcile_verified(p_user uuid,p_job uuid,p_ordinal integer)
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare j public.studio_stage_jobs%rowtype; s public.studio_stage_steps%rowtype;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user for update;
 if not found then return jsonb_build_object('state','denied');end if;
 select * into s from public.studio_stage_steps where job_id=p_job and ordinal=p_ordinal for update;
 if not found then return jsonb_build_object('state','denied');end if;
 if s.state='ready' then return jsonb_build_object('state',j.state,'idempotent',true);end if;
 if j.state<>'reconcile_required' or s.state<>'reconcile_required' or s.error_code is distinct from 'provider_cost_evidence_required'
 or s.claim_token is null or s.receipt is null or s.artifact_base64 is null then return jsonb_build_object('state','denied');end if;
 if not exists(select 1 from public.studio_stage_verified_costs e join public.studio_stage_cost_tariffs t
 on t.version=j.tariff_version and t.operation=s.operation and t.provider=e.provider and t.model=e.model and t.credits=s.credits
 where e.job_id=j.id and e.ordinal=s.ordinal and e.user_id=j.user_id and e.claim_token=s.claim_token and e.plan_hash=j.plan_hash
 and e.provider=s.receipt->>'provider' and e.model=s.receipt->>'model' and e.provider_request_id=s.receipt->>'providerRequestId'
 and e.artifact_sha256=s.receipt->>'deliverySha256' and e.actual_micro_usd<=t.max_micro_usd)
 then return jsonb_build_object('state','cost_evidence_required');end if;
 update public.studio_stage_jobs set state='running',updated_at=now() where id=j.id;
 update public.studio_stage_steps set state='claimed' where job_id=j.id and ordinal=s.ordinal;
 return public.studio_stage_finish(p_user,p_job,p_ordinal,s.claim_token,'ready',s.receipt,s.artifact_base64,null);
end $body$;
revoke all on function public.studio_stage_reconcile_verified(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.studio_stage_reconcile_verified(uuid,uuid,integer) to service_role;
create function public.studio_stage_reconcile_next()
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare a record;result jsonb;
begin
 select j.id,j.user_id,s.ordinal into a from public.studio_stage_jobs j join public.studio_stage_steps s on s.job_id=j.id
 join public.studio_stage_verified_costs e on e.job_id=s.job_id and e.ordinal=s.ordinal and e.user_id=j.user_id and e.claim_token=s.claim_token and e.plan_hash=j.plan_hash
 join public.studio_stage_cost_tariffs t on t.version=j.tariff_version and t.operation=s.operation and t.provider=e.provider and t.model=e.model and t.credits=s.credits
 where j.state='reconcile_required' and s.state='reconcile_required' and s.error_code='provider_cost_evidence_required'
 and e.provider=s.receipt->>'provider' and e.model=s.receipt->>'model' and e.provider_request_id=s.receipt->>'providerRequestId'
 and e.artifact_sha256=s.receipt->>'deliverySha256' and e.actual_micro_usd<=t.max_micro_usd
 order by j.updated_at,j.id,s.ordinal limit 1 for update of j skip locked;
 if not found then return jsonb_build_object('state','idle','processed',0);end if;
 result:=public.studio_stage_reconcile_verified(a.user_id,a.id,a.ordinal);
 return jsonb_build_object('state',result->>'state','processed',1);
end $body$;
revoke all on function public.studio_stage_reconcile_next() from public,anon,authenticated;
grant execute on function public.studio_stage_reconcile_next() to service_role;
