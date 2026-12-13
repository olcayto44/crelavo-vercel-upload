begin;
create table if not exists public.studio_bundle_customer_policy(
 kind text primary key check(kind in ('brand_kit','campaign')),
 enabled boolean not null default false,
 credits integer not null check((kind='brand_kit' and credits=3000) or (kind='campaign' and credits=2500))
);
insert into public.studio_bundle_customer_policy(kind,credits) values('brand_kit',3000),('campaign',2500) on conflict(kind) do nothing;
create table if not exists public.studio_bundle_customer_jobs(
 id uuid primary key,user_id uuid not null references public.profiles(id),
 kind text not null references public.studio_bundle_customer_policy(kind),
 plan_hash text not null check(plan_hash~'^[a-f0-9]{64}$'),
 brief jsonb not null check(pg_column_size(brief)<=12000),
 credits integer not null check((kind='brand_kit' and credits=3000) or (kind='campaign' and credits=2500)),
 state text not null check(state in ('reserved','settled','cancelled')),
 credit_period jsonb not null,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '15 minutes',
 updated_at timestamptz not null default now(),
 artifact_sha text check(artifact_sha~'^[a-f0-9]{64}$'),
 artifact_bytes bigint check(artifact_bytes between 1024 and 45000000),
 artifact_path text
);
alter table public.studio_bundle_customer_policy enable row level security;
alter table public.studio_bundle_customer_jobs enable row level security;
revoke all on public.studio_bundle_customer_policy,public.studio_bundle_customer_jobs from public,anon,authenticated,service_role;
grant select on public.studio_bundle_customer_policy,public.studio_bundle_customer_jobs to service_role;
grant insert,update on public.studio_bundle_customer_jobs to service_role;
create or replace function public.studio_bundle_customer_transition(p_user uuid,p_id uuid,p_kind text,p_action text,p_hash text,p_brief jsonb default null,p_sha text default null,p_bytes bigint default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_bundle_customer_jobs%rowtype; w public.credit_balances%rowtype; t public.studio_bundle_customer_policy%rowtype; period jsonb; existing boolean; n integer; k integer; expected_path text;
begin
 if p_user is null or p_id is null or p_kind is null or p_kind not in ('brand_kit','campaign') or p_action is null or p_action not in ('reserve','settle','cancel') or coalesce(p_hash,'')!~'^[a-f0-9]{64}$' then raise exception 'bundle_invalid_scope';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-bundle-v1:'||p_user::text,0));
 select * into j from public.studio_bundle_customer_jobs where id=p_id for update;existing:=found;
 if existing and (j.user_id<>p_user or j.kind<>p_kind or j.plan_hash<>p_hash or (p_action='reserve' and j.brief is distinct from p_brief)) then raise exception 'bundle_request_conflict';end if;
 if not existing and p_action<>'reserve' then raise exception 'bundle_not_found';end if;
 if existing and p_action='reserve' then return jsonb_build_object('state',j.state,'credits',j.credits,'idempotent',true);end if;
 if existing and j.state in ('settled','cancelled') then
  if p_action='settle' and j.state='settled' and (j.artifact_sha,j.artifact_bytes) is not distinct from (p_sha,p_bytes) or p_action='cancel' and j.state='cancelled' then return jsonb_build_object('state',j.state,'idempotent',true,'credits',j.credits);end if;
  raise exception 'bundle_terminal_conflict';
 end if;
 if p_action='reserve' then
  select * into t from public.studio_bundle_customer_policy where kind=p_kind;
  if not found or not t.enabled then raise exception 'bundle_policy_disabled';end if;
  if p_brief is null or jsonb_typeof(p_brief)<>'object' or pg_column_size(p_brief)>12000 then raise exception 'bundle_brief_invalid';end if;
  if exists(select 1 from public.studio_bundle_customer_jobs where user_id=p_user and state='reserved') then raise exception 'bundle_inflight';end if;
 elsif p_action='settle' then
  if j.state<>'reserved' or j.expires_at<=now() or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 1024 and 45000000 then raise exception 'bundle_artifact_invalid';end if;
  expected_path:='bundle/'||p_user::text||'/'||p_id::text||'/'||p_sha||'.zip';
  if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-final-private' and o.name=expected_path and o.metadata->>'size'=p_bytes::text and o.metadata->>'mimetype'='application/zip') then raise exception 'bundle_private_artifact_missing';end if;
 elsif j.state<>'reserved' then raise exception 'bundle_cancel_denied';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.balance is null or w.reserved is null or w.balance<w.reserved or w.reserved<0 or w.current_subscription_credits is null or w.rolled_over_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.bonus_credits+w.topup_credits then raise exception 'bundle_wallet_review';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action in ('reserve','settle') and ((w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)) then raise exception 'bundle_credit_expired';end if;
 if p_action='reserve' then
  if w.balance-w.reserved<t.credits then raise exception 'bundle_insufficient_credits';end if;
  insert into public.studio_bundle_customer_jobs(id,user_id,kind,plan_hash,brief,credits,state,credit_period) values(p_id,p_user,p_kind,p_hash,p_brief,t.credits,'reserved',period);
  update public.credit_balances set reserved=reserved+t.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',t.credits,'studio-bundle:'||p_id::text);
  return jsonb_build_object('state','reserved','credits',t.credits);
 end if;
 if w.reserved<j.credits or j.credit_period is distinct from period then raise exception 'bundle_wallet_period_review';end if;
 if p_action='cancel' then
  update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
  update public.studio_bundle_customer_jobs set state='cancelled',updated_at=now() where id=p_id;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'studio-bundle:'||p_id::text);
  return jsonb_build_object('state','cancelled','released',j.credits);
 end if;
 n:=j.credits;k:=least(n,w.rolled_over_credits);w.rolled_over_credits:=w.rolled_over_credits-k;n:=n-k;k:=least(n,w.current_subscription_credits);w.current_subscription_credits:=w.current_subscription_credits-k;n:=n-k;k:=least(n,w.bonus_credits);w.bonus_credits:=w.bonus_credits-k;n:=n-k;k:=least(n,w.topup_credits);w.topup_credits:=w.topup_credits-k;n:=n-k;
 if n<>0 then raise exception 'bundle_wallet_review';end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 update public.studio_bundle_customer_jobs set state='settled',artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_path=expected_path,updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-bundle:'||p_id::text);
 return jsonb_build_object('state','settled','credits',j.credits);
end $$;
revoke all on function public.studio_bundle_customer_transition(uuid,uuid,text,text,text,jsonb,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.studio_bundle_customer_transition(uuid,uuid,text,text,text,jsonb,text,bigint) to service_role;
commit;
