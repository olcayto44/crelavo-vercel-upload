begin;
create table if not exists public.studio_speech_customer_policy(
 singleton boolean primary key check(singleton),
 enabled boolean not null default false,
 credits integer not null check(credits=100),
 cap_micro_usd integer not null check(cap_micro_usd=50000),
 daily_micro_usd integer not null check(daily_micro_usd=100000)
);
insert into public.studio_speech_customer_policy(singleton,enabled,credits,cap_micro_usd,daily_micro_usd) values(true,false,100,50000,100000) on conflict(singleton) do nothing;
create table if not exists public.studio_speech_customer_jobs(
 id uuid primary key,user_id uuid not null references public.profiles(id),
 plan_hash text not null check(plan_hash~'^[a-f0-9]{64}$'),
 prompt text not null check(length(btrim(prompt)) between 1 and 3500),
 state text not null check(state in ('reserved','claimed','submitted','settled','cancelled','reconcile_required')),
 credits integer not null check(credits=100),cap_micro_usd integer not null check(cap_micro_usd=50000),
 credit_period jsonb not null,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '15 minutes',
 claimed_at timestamptz,request_id uuid unique,actual_micro_usd integer check(actual_micro_usd between 0 and 50000),
 receipt_hash text check(receipt_hash~'^[a-f0-9]{64}$'),artifact_sha text check(artifact_sha~'^[a-f0-9]{64}$'),artifact_bytes bigint check(artifact_bytes between 1024 and 12582912),artifact_path text,
 updated_at timestamptz not null default now()
);
alter table public.studio_speech_customer_policy enable row level security;
alter table public.studio_speech_customer_jobs enable row level security;
revoke all on public.studio_speech_customer_policy,public.studio_speech_customer_jobs from public,anon,authenticated,service_role;
grant select on public.studio_speech_customer_policy,public.studio_speech_customer_jobs to service_role;
grant insert,update on public.studio_speech_customer_jobs to service_role;
create or replace function public.studio_speech_customer_transition(p_user uuid,p_id uuid,p_action text,p_hash text,p_prompt text default null,p_task uuid default null,p_receipt text default null,p_cost integer default null,p_sha text default null,p_bytes bigint default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_speech_customer_jobs%rowtype; w public.credit_balances%rowtype; policy public.studio_speech_customer_policy%rowtype; period jsonb; existing boolean; committed bigint; n integer; k integer; expected_path text;
begin
 if p_user is null or p_id is null or coalesce(p_hash,'')!~'^[a-f0-9]{64}$' or p_action is null or p_action not in ('reserve','claim','submit','settle','cancel','fail') then raise exception 'speech_invalid_scope';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-speech-customer-v1',0));
 select * into j from public.studio_speech_customer_jobs where id=p_id for update;existing:=found;
 if existing and (j.user_id<>p_user or j.plan_hash<>p_hash or (p_action='reserve' and j.prompt is distinct from p_prompt)) then raise exception 'speech_request_conflict';end if;
 if not existing and p_action<>'reserve' then raise exception 'speech_job_not_found';end if;
 if existing and p_action='reserve' then return jsonb_build_object('state',j.state,'idempotent',true,'credits',j.credits);end if;
 if existing and j.state in ('settled','cancelled') then
  if p_action='settle' and j.state='settled' and (j.request_id,j.actual_micro_usd,j.receipt_hash,j.artifact_sha,j.artifact_bytes) is not distinct from (p_task,p_cost,p_receipt,p_sha,p_bytes) then return jsonb_build_object('state','settled','idempotent',true);end if;
  if p_action in ('cancel','fail') and j.state='cancelled' and (p_action='cancel' and j.request_id is null or p_action='fail' and (j.request_id,j.actual_micro_usd,j.receipt_hash) is not distinct from (p_task,p_cost,p_receipt)) then return jsonb_build_object('state','cancelled','idempotent',true);end if;
  raise exception 'speech_terminal_conflict';
 end if;
 if p_action in ('reserve','claim') then
  select * into policy from public.studio_speech_customer_policy where singleton;
  if not found or not policy.enabled then raise exception 'speech_policy_disabled';end if;
  if not exists(select 1 from public.profiles where id=p_user) then raise exception 'speech_owner_unverified';end if;
 end if;
 if p_action='reserve' then
  if p_prompt is null or length(btrim(p_prompt)) not between 1 and 3500 then raise exception 'speech_prompt_invalid';end if;
  if exists(select 1 from public.studio_speech_customer_jobs where state in ('reserved','claimed','submitted','reconcile_required')) then raise exception 'speech_single_inflight';end if;
  select coalesce(sum(cap_micro_usd),0) into committed from public.studio_speech_customer_jobs where claimed_at>=now()-interval '24 hours';
  if committed+policy.cap_micro_usd>policy.daily_micro_usd then raise exception 'speech_daily_limit';end if;
 elsif p_action='claim' then
  if j.state<>'reserved' or j.expires_at<=now() then raise exception 'speech_claim_denied';end if;
 elsif p_action='submit' then
  if j.state='submitted' and j.request_id=p_task then return jsonb_build_object('state','submitted','idempotent',true);end if;
  if j.state<>'claimed' or p_task is null then raise exception 'speech_submit_denied';end if;
  update public.studio_speech_customer_jobs set state='submitted',request_id=p_task,updated_at=now() where id=p_id;
  return jsonb_build_object('state','submitted');
 elsif p_action='cancel' then
  if j.state<>'reserved' or j.claimed_at is not null then raise exception 'speech_cancel_denied';end if;
 elsif p_action in ('settle','fail') then
  if j.state<>'submitted' or p_task is null or p_task is distinct from j.request_id or coalesce(p_receipt,'')!~'^[a-f0-9]{64}$' or p_cost is null or p_cost<0 or p_cost>j.cap_micro_usd then raise exception 'speech_receipt_unverified';end if;
  if p_action='settle' then
   if p_cost<=0 or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 1024 and 12582912 then raise exception 'speech_artifact_unverified';end if;
   expected_path:='speech/'||p_user::text||'/'||p_id::text||'/'||p_sha||'.mp3';
   if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-final-private' and o.name=expected_path and o.metadata->>'size'=p_bytes::text and o.metadata->>'mimetype'='audio/mpeg') then raise exception 'speech_private_artifact_missing';end if;
  elsif p_cost<>0 or p_sha is not null or p_bytes is not null then raise exception 'speech_failure_review_required';end if;
 end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.balance is null or w.reserved is null or w.balance<w.reserved or w.reserved<0 or w.current_subscription_credits is null or w.rolled_over_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.bonus_credits+w.topup_credits then raise exception 'speech_wallet_review';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action in ('reserve','claim','settle') and ((w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)) then raise exception 'speech_credit_expired';end if;
 if p_action='reserve' then
  if w.balance-w.reserved<policy.credits then raise exception 'speech_insufficient_credits';end if;
  insert into public.studio_speech_customer_jobs(id,user_id,plan_hash,prompt,state,credits,cap_micro_usd,credit_period) values(p_id,p_user,p_hash,p_prompt,'reserved',policy.credits,policy.cap_micro_usd,period);
  update public.credit_balances set reserved=reserved+policy.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',policy.credits,'studio-speech:'||p_id::text);
  return jsonb_build_object('state','reserved','credits',policy.credits);
 end if;
 if w.reserved<j.credits or j.credit_period is distinct from period then raise exception 'speech_wallet_period_review';end if;
 if p_action='claim' then update public.studio_speech_customer_jobs set state='claimed',claimed_at=now(),updated_at=now() where id=p_id;return jsonb_build_object('state','claimed');end if;
 if p_action in ('cancel','fail') then
  update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
  update public.studio_speech_customer_jobs set state='cancelled',receipt_hash=p_receipt,actual_micro_usd=p_cost,updated_at=now() where id=p_id;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'studio-speech:'||p_id::text);
  return jsonb_build_object('state','cancelled','released',j.credits);
 end if;
 n:=j.credits;k:=least(n,w.rolled_over_credits);w.rolled_over_credits:=w.rolled_over_credits-k;n:=n-k;k:=least(n,w.current_subscription_credits);w.current_subscription_credits:=w.current_subscription_credits-k;n:=n-k;k:=least(n,w.bonus_credits);w.bonus_credits:=w.bonus_credits-k;n:=n-k;k:=least(n,w.topup_credits);w.topup_credits:=w.topup_credits-k;n:=n-k;
 if n<>0 then raise exception 'speech_wallet_review';end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 update public.studio_speech_customer_jobs set state='settled',actual_micro_usd=p_cost,receipt_hash=p_receipt,artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_path=expected_path,updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-speech:'||p_id::text);
 return jsonb_build_object('state','settled','credits',j.credits);
end $$;
revoke all on function public.studio_speech_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_speech_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) to service_role;
commit;

begin;
create table if not exists public.studio_voiceclone_customer_policy(
 singleton boolean primary key check(singleton),
 enabled boolean not null default false,
 credits integer not null check(credits=350),
 cap_micro_usd integer not null check(cap_micro_usd=30000),
 daily_micro_usd integer not null check(daily_micro_usd=60000)
);
insert into public.studio_voiceclone_customer_policy(singleton,enabled,credits,cap_micro_usd,daily_micro_usd) values(true,false,350,30000,60000) on conflict(singleton) do nothing;
create table if not exists public.studio_voiceclone_customer_jobs(
 id uuid primary key,user_id uuid not null references public.profiles(id),
 plan_hash text not null check(plan_hash~'^[a-f0-9]{64}$'),
 prompt text not null check(length(btrim(prompt)) between 1 and 3500),
 state text not null check(state in ('reserved','claimed','submitted','settled','cancelled','reconcile_required')),
 credits integer not null check(credits=350),cap_micro_usd integer not null check(cap_micro_usd=30000),
 credit_period jsonb not null,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '15 minutes',
 claimed_at timestamptz,request_id uuid unique,actual_micro_usd integer check(actual_micro_usd between 0 and 30000),
 receipt_hash text check(receipt_hash~'^[a-f0-9]{64}$'),artifact_sha text check(artifact_sha~'^[a-f0-9]{64}$'),artifact_bytes bigint check(artifact_bytes between 1024 and 12582912),artifact_path text,
 updated_at timestamptz not null default now()
);
alter table public.studio_voiceclone_customer_policy enable row level security;
alter table public.studio_voiceclone_customer_jobs enable row level security;
revoke all on public.studio_voiceclone_customer_policy,public.studio_voiceclone_customer_jobs from public,anon,authenticated,service_role;
grant select on public.studio_voiceclone_customer_policy,public.studio_voiceclone_customer_jobs to service_role;
grant insert,update on public.studio_voiceclone_customer_jobs to service_role;
create or replace function public.studio_voiceclone_customer_transition(p_user uuid,p_id uuid,p_action text,p_hash text,p_prompt text default null,p_task uuid default null,p_receipt text default null,p_cost integer default null,p_sha text default null,p_bytes bigint default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_voiceclone_customer_jobs%rowtype; w public.credit_balances%rowtype; policy public.studio_voiceclone_customer_policy%rowtype; period jsonb; existing boolean; committed bigint; n integer; k integer; expected_path text;
begin
 if p_user is null or p_id is null or coalesce(p_hash,'')!~'^[a-f0-9]{64}$' or p_action is null or p_action not in ('reserve','claim','submit','settle','cancel','fail') then raise exception 'voiceclone_invalid_scope';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-voiceclone-customer-v1',0));
 select * into j from public.studio_voiceclone_customer_jobs where id=p_id for update;existing:=found;
 if existing and (j.user_id<>p_user or j.plan_hash<>p_hash or (p_action='reserve' and j.prompt is distinct from p_prompt)) then raise exception 'voiceclone_request_conflict';end if;
 if not existing and p_action<>'reserve' then raise exception 'voiceclone_job_not_found';end if;
 if existing and p_action='reserve' then return jsonb_build_object('state',j.state,'idempotent',true,'credits',j.credits);end if;
 if existing and j.state in ('settled','cancelled') then
  if p_action='settle' and j.state='settled' and (j.request_id,j.actual_micro_usd,j.receipt_hash,j.artifact_sha,j.artifact_bytes) is not distinct from (p_task,p_cost,p_receipt,p_sha,p_bytes) then return jsonb_build_object('state','settled','idempotent',true);end if;
  if p_action in ('cancel','fail') and j.state='cancelled' and (p_action='cancel' and j.request_id is null or p_action='fail' and (j.request_id,j.actual_micro_usd,j.receipt_hash) is not distinct from (p_task,p_cost,p_receipt)) then return jsonb_build_object('state','cancelled','idempotent',true);end if;
  raise exception 'voiceclone_terminal_conflict';
 end if;
 if p_action in ('reserve','claim') then
  select * into policy from public.studio_voiceclone_customer_policy where singleton;
  if not found or not policy.enabled then raise exception 'voiceclone_policy_disabled';end if;
  if not exists(select 1 from public.profiles where id=p_user) then raise exception 'voiceclone_owner_unverified';end if;
 end if;
 if p_action='reserve' then
  if p_prompt is null or length(btrim(p_prompt)) not between 1 and 3500 then raise exception 'voiceclone_prompt_invalid';end if;
  if exists(select 1 from public.studio_voiceclone_customer_jobs where state in ('reserved','claimed','submitted','reconcile_required')) then raise exception 'voiceclone_single_inflight';end if;
  select coalesce(sum(cap_micro_usd),0) into committed from public.studio_voiceclone_customer_jobs where claimed_at>=now()-interval '24 hours';
  if committed+policy.cap_micro_usd>policy.daily_micro_usd then raise exception 'voiceclone_daily_limit';end if;
 elsif p_action='claim' then
  if j.state<>'reserved' or j.expires_at<=now() then raise exception 'voiceclone_claim_denied';end if;
 elsif p_action='submit' then
  if j.state='submitted' and j.request_id=p_task then return jsonb_build_object('state','submitted','idempotent',true);end if;
  if j.state<>'claimed' or p_task is null then raise exception 'voiceclone_submit_denied';end if;
  update public.studio_voiceclone_customer_jobs set state='submitted',request_id=p_task,updated_at=now() where id=p_id;
  return jsonb_build_object('state','submitted');
 elsif p_action='cancel' then
  if j.state<>'reserved' or j.claimed_at is not null then raise exception 'voiceclone_cancel_denied';end if;
 elsif p_action in ('settle','fail') then
  if j.state<>'submitted' or p_task is null or p_task is distinct from j.request_id or coalesce(p_receipt,'')!~'^[a-f0-9]{64}$' or p_cost is null or p_cost<0 or p_cost>j.cap_micro_usd then raise exception 'voiceclone_receipt_unverified';end if;
  if p_action='settle' then
   if p_cost<=0 or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 1024 and 12582912 then raise exception 'voiceclone_artifact_unverified';end if;
   expected_path:='voiceclone/'||p_user::text||'/'||p_id::text||'/'||p_sha||'.wav';
   if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-final-private' and o.name=expected_path and o.metadata->>'size'=p_bytes::text and o.metadata->>'mimetype'='audio/wav') then raise exception 'voiceclone_private_artifact_missing';end if;
  elsif p_cost<>0 or p_sha is not null or p_bytes is not null then raise exception 'voiceclone_failure_review_required';end if;
 end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.balance is null or w.reserved is null or w.balance<w.reserved or w.reserved<0 or w.current_subscription_credits is null or w.rolled_over_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.bonus_credits+w.topup_credits then raise exception 'voiceclone_wallet_review';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action in ('reserve','claim','settle') and ((w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)) then raise exception 'voiceclone_credit_expired';end if;
 if p_action='reserve' then
  if w.balance-w.reserved<policy.credits then raise exception 'voiceclone_insufficient_credits';end if;
  insert into public.studio_voiceclone_customer_jobs(id,user_id,plan_hash,prompt,state,credits,cap_micro_usd,credit_period) values(p_id,p_user,p_hash,p_prompt,'reserved',policy.credits,policy.cap_micro_usd,period);
  update public.credit_balances set reserved=reserved+policy.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',policy.credits,'studio-voiceclone:'||p_id::text);
  return jsonb_build_object('state','reserved','credits',policy.credits);
 end if;
 if w.reserved<j.credits or j.credit_period is distinct from period then raise exception 'voiceclone_wallet_period_review';end if;
 if p_action='claim' then update public.studio_voiceclone_customer_jobs set state='claimed',claimed_at=now(),updated_at=now() where id=p_id;return jsonb_build_object('state','claimed');end if;
 if p_action in ('cancel','fail') then
  update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
  update public.studio_voiceclone_customer_jobs set state='cancelled',receipt_hash=p_receipt,actual_micro_usd=p_cost,updated_at=now() where id=p_id;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'studio-voiceclone:'||p_id::text);
  return jsonb_build_object('state','cancelled','released',j.credits);
 end if;
 n:=j.credits;k:=least(n,w.rolled_over_credits);w.rolled_over_credits:=w.rolled_over_credits-k;n:=n-k;k:=least(n,w.current_subscription_credits);w.current_subscription_credits:=w.current_subscription_credits-k;n:=n-k;k:=least(n,w.bonus_credits);w.bonus_credits:=w.bonus_credits-k;n:=n-k;k:=least(n,w.topup_credits);w.topup_credits:=w.topup_credits-k;n:=n-k;
 if n<>0 then raise exception 'voiceclone_wallet_review';end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 update public.studio_voiceclone_customer_jobs set state='settled',actual_micro_usd=p_cost,receipt_hash=p_receipt,artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_path=expected_path,updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-voiceclone:'||p_id::text);
 return jsonb_build_object('state','settled','credits',j.credits);
end $$;
revoke all on function public.studio_voiceclone_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_voiceclone_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) to service_role;
commit;

begin;
create table if not exists public.studio_avatar_customer_policy(
 singleton boolean primary key check(singleton),
 enabled boolean not null default false,
 credits integer not null check(credits=650),
 cap_micro_usd integer not null check(cap_micro_usd=500000),
 daily_micro_usd integer not null check(daily_micro_usd=1000000)
);
insert into public.studio_avatar_customer_policy(singleton,enabled,credits,cap_micro_usd,daily_micro_usd) values(true,false,650,500000,1000000) on conflict(singleton) do nothing;
create table if not exists public.studio_avatar_customer_jobs(
 id uuid primary key,user_id uuid not null references public.profiles(id),
 plan_hash text not null check(plan_hash~'^[a-f0-9]{64}$'),
 prompt text not null check(length(btrim(prompt)) between 1 and 3500),
 state text not null check(state in ('reserved','claimed','submitted','settled','cancelled','reconcile_required')),
 credits integer not null check(credits=650),cap_micro_usd integer not null check(cap_micro_usd=500000),
 credit_period jsonb not null,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '15 minutes',
 claimed_at timestamptz,request_id uuid unique,actual_micro_usd integer check(actual_micro_usd between 0 and 500000),
 receipt_hash text check(receipt_hash~'^[a-f0-9]{64}$'),artifact_sha text check(artifact_sha~'^[a-f0-9]{64}$'),artifact_bytes bigint check(artifact_bytes between 1024 and 25165824),artifact_path text,
 updated_at timestamptz not null default now()
);
alter table public.studio_avatar_customer_policy enable row level security;
alter table public.studio_avatar_customer_jobs enable row level security;
revoke all on public.studio_avatar_customer_policy,public.studio_avatar_customer_jobs from public,anon,authenticated,service_role;
grant select on public.studio_avatar_customer_policy,public.studio_avatar_customer_jobs to service_role;
grant insert,update on public.studio_avatar_customer_jobs to service_role;
create or replace function public.studio_avatar_customer_transition(p_user uuid,p_id uuid,p_action text,p_hash text,p_prompt text default null,p_task uuid default null,p_receipt text default null,p_cost integer default null,p_sha text default null,p_bytes bigint default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_avatar_customer_jobs%rowtype; w public.credit_balances%rowtype; policy public.studio_avatar_customer_policy%rowtype; period jsonb; existing boolean; committed bigint; n integer; k integer; expected_path text;
begin
 if p_user is null or p_id is null or coalesce(p_hash,'')!~'^[a-f0-9]{64}$' or p_action is null or p_action not in ('reserve','claim','submit','settle','cancel','fail') then raise exception 'avatar_invalid_scope';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-avatar-customer-v1',0));
 select * into j from public.studio_avatar_customer_jobs where id=p_id for update;existing:=found;
 if existing and (j.user_id<>p_user or j.plan_hash<>p_hash or (p_action='reserve' and j.prompt is distinct from p_prompt)) then raise exception 'avatar_request_conflict';end if;
 if not existing and p_action<>'reserve' then raise exception 'avatar_job_not_found';end if;
 if existing and p_action='reserve' then return jsonb_build_object('state',j.state,'idempotent',true,'credits',j.credits);end if;
 if existing and j.state in ('settled','cancelled') then
  if p_action='settle' and j.state='settled' and (j.request_id,j.actual_micro_usd,j.receipt_hash,j.artifact_sha,j.artifact_bytes) is not distinct from (p_task,p_cost,p_receipt,p_sha,p_bytes) then return jsonb_build_object('state','settled','idempotent',true);end if;
  if p_action in ('cancel','fail') and j.state='cancelled' and (p_action='cancel' and j.request_id is null or p_action='fail' and (j.request_id,j.actual_micro_usd,j.receipt_hash) is not distinct from (p_task,p_cost,p_receipt)) then return jsonb_build_object('state','cancelled','idempotent',true);end if;
  raise exception 'avatar_terminal_conflict';
 end if;
 if p_action in ('reserve','claim') then
  select * into policy from public.studio_avatar_customer_policy where singleton;
  if not found or not policy.enabled then raise exception 'avatar_policy_disabled';end if;
  if not exists(select 1 from public.profiles where id=p_user) then raise exception 'avatar_owner_unverified';end if;
 end if;
 if p_action='reserve' then
  if p_prompt is null or length(btrim(p_prompt)) not between 1 and 3500 then raise exception 'avatar_prompt_invalid';end if;
  if exists(select 1 from public.studio_avatar_customer_jobs where state in ('reserved','claimed','submitted','reconcile_required')) then raise exception 'avatar_single_inflight';end if;
  select coalesce(sum(cap_micro_usd),0) into committed from public.studio_avatar_customer_jobs where claimed_at>=now()-interval '24 hours';
  if committed+policy.cap_micro_usd>policy.daily_micro_usd then raise exception 'avatar_daily_limit';end if;
 elsif p_action='claim' then
  if j.state<>'reserved' or j.expires_at<=now() then raise exception 'avatar_claim_denied';end if;
 elsif p_action='submit' then
  if j.state='submitted' and j.request_id=p_task then return jsonb_build_object('state','submitted','idempotent',true);end if;
  if j.state<>'claimed' or p_task is null then raise exception 'avatar_submit_denied';end if;
  update public.studio_avatar_customer_jobs set state='submitted',request_id=p_task,updated_at=now() where id=p_id;
  return jsonb_build_object('state','submitted');
 elsif p_action='cancel' then
  if j.state<>'reserved' or j.claimed_at is not null then raise exception 'avatar_cancel_denied';end if;
 elsif p_action in ('settle','fail') then
  if j.state<>'submitted' or p_task is null or p_task is distinct from j.request_id or coalesce(p_receipt,'')!~'^[a-f0-9]{64}$' or p_cost is null or p_cost<0 or p_cost>j.cap_micro_usd then raise exception 'avatar_receipt_unverified';end if;
  if p_action='settle' then
   if p_cost<=0 or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 1024 and 25165824 then raise exception 'avatar_artifact_unverified';end if;
   expected_path:='avatar/'||p_user::text||'/'||p_id::text||'/'||p_sha||'.mp4';
   if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-final-private' and o.name=expected_path and o.metadata->>'size'=p_bytes::text and o.metadata->>'mimetype'='video/mp4') then raise exception 'avatar_private_artifact_missing';end if;
  elsif p_cost<>0 or p_sha is not null or p_bytes is not null then raise exception 'avatar_failure_review_required';end if;
 end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.balance is null or w.reserved is null or w.balance<w.reserved or w.reserved<0 or w.current_subscription_credits is null or w.rolled_over_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.bonus_credits+w.topup_credits then raise exception 'avatar_wallet_review';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action in ('reserve','claim','settle') and ((w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)) then raise exception 'avatar_credit_expired';end if;
 if p_action='reserve' then
  if w.balance-w.reserved<policy.credits then raise exception 'avatar_insufficient_credits';end if;
  insert into public.studio_avatar_customer_jobs(id,user_id,plan_hash,prompt,state,credits,cap_micro_usd,credit_period) values(p_id,p_user,p_hash,p_prompt,'reserved',policy.credits,policy.cap_micro_usd,period);
  update public.credit_balances set reserved=reserved+policy.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',policy.credits,'studio-avatar:'||p_id::text);
  return jsonb_build_object('state','reserved','credits',policy.credits);
 end if;
 if w.reserved<j.credits or j.credit_period is distinct from period then raise exception 'avatar_wallet_period_review';end if;
 if p_action='claim' then update public.studio_avatar_customer_jobs set state='claimed',claimed_at=now(),updated_at=now() where id=p_id;return jsonb_build_object('state','claimed');end if;
 if p_action in ('cancel','fail') then
  update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
  update public.studio_avatar_customer_jobs set state='cancelled',receipt_hash=p_receipt,actual_micro_usd=p_cost,updated_at=now() where id=p_id;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'studio-avatar:'||p_id::text);
  return jsonb_build_object('state','cancelled','released',j.credits);
 end if;
 n:=j.credits;k:=least(n,w.rolled_over_credits);w.rolled_over_credits:=w.rolled_over_credits-k;n:=n-k;k:=least(n,w.current_subscription_credits);w.current_subscription_credits:=w.current_subscription_credits-k;n:=n-k;k:=least(n,w.bonus_credits);w.bonus_credits:=w.bonus_credits-k;n:=n-k;k:=least(n,w.topup_credits);w.topup_credits:=w.topup_credits-k;n:=n-k;
 if n<>0 then raise exception 'avatar_wallet_review';end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 update public.studio_avatar_customer_jobs set state='settled',actual_micro_usd=p_cost,receipt_hash=p_receipt,artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_path=expected_path,updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-avatar:'||p_id::text);
 return jsonb_build_object('state','settled','credits',j.credits);
end $$;
revoke all on function public.studio_avatar_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_avatar_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) to service_role;
commit;
