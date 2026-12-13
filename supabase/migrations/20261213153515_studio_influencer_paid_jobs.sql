create table public.studio_influencer_jobs(
 id uuid primary key,user_id uuid not null references auth.users(id) on delete cascade,draft_id uuid not null references public.studio_influencer_training_drafts(id),
 kind text not null check(kind in ('train','image')),model_job_id uuid references public.studio_influencer_jobs(id),prompt text,
 state text not null default 'reserved' check(state in ('reserved','claimed','submitted','settled','cancelled','review')),
 credits integer not null,cap_micro_usd integer not null,credit_period jsonb not null,claimed_at timestamptz,request_id uuid unique,
 receipt_hash text,actual_micro_usd integer,artifact_sha text,artifact_bytes bigint,artifact_manifest jsonb,provider_weight_url text,
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '15 minutes',updated_at timestamptz not null default now(),
 check((kind='train' and credits=1000 and cap_micro_usd=2400000 and model_job_id is null and prompt is null) or (kind='image' and credits=100 and cap_micro_usd=50000 and model_job_id is not null and prompt is not null and length(prompt) between 1 and 1000)),
 check(state<>'settled' or (request_id is not null and receipt_hash is not null and receipt_hash~'^[a-f0-9]{64}$' and actual_micro_usd is not null and actual_micro_usd between 1 and cap_micro_usd and artifact_sha is not null and artifact_sha~'^[a-f0-9]{64}$' and artifact_bytes is not null and artifact_bytes between 1024 and 250000000 and artifact_manifest is not null and (kind<>'train' or provider_weight_url is not null)))
);
create unique index studio_influencer_one_active on public.studio_influencer_jobs((true)) where state in ('reserved','claimed','submitted','review');
create unique index studio_influencer_one_model on public.studio_influencer_jobs(draft_id) where kind='train' and state<>'cancelled';
alter table public.studio_influencer_jobs enable row level security;
revoke all on public.studio_influencer_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.studio_influencer_jobs to service_role;
create table public.studio_influencer_policy(singleton boolean primary key default true check(singleton),enabled boolean not null default false);
insert into public.studio_influencer_policy(singleton,enabled) values(true,false);
alter table public.studio_influencer_policy enable row level security;
revoke all on public.studio_influencer_policy from public,anon,authenticated;
grant select,update on public.studio_influencer_policy to service_role;
create function public.studio_influencer_transition(p_user uuid,p_id uuid,p_action text,p_draft uuid default null,p_kind text default null,p_model uuid default null,p_prompt text default null,p_task uuid default null,p_cost integer default null,p_receipt text default null,p_sha text default null,p_bytes bigint default null,p_manifest jsonb default null,p_weight_url text default null)
returns jsonb language plpgsql set search_path='' as $fn$
declare j public.studio_influencer_jobs%rowtype; d public.studio_influencer_training_drafts%rowtype; w public.credit_balances%rowtype; period jsonb; charge int; cap int; n int; k int; committed bigint;
begin
 if p_user is null or p_id is null or p_action is null or p_action not in ('reserve','claim','submit','cancel','fail','settle') then raise exception 'influencer_scope'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-influencer-paid-v1',0));
 select * into j from public.studio_influencer_jobs where id=p_id for update;
 if found then
  if j.user_id<>p_user then raise exception 'influencer_owner'; end if;
  if p_action='reserve' then
   if (j.draft_id,j.kind,j.model_job_id,j.prompt) is distinct from (p_draft,p_kind,p_model,p_prompt) then raise exception 'influencer_conflict'; end if;
   return jsonb_build_object('state',j.state,'credits',j.credits);
  end if;
  if j.state in ('settled','cancelled') then raise exception 'influencer_terminal'; end if;
 elsif p_action<>'reserve' then raise exception 'influencer_not_found'; end if;
 if p_action in ('reserve','claim') and not exists(select 1 from public.studio_influencer_policy where singleton and enabled) then raise exception 'influencer_disabled'; end if;
 if p_action='reserve' then
  if p_kind is null or p_kind not in ('train','image') or not exists(select 1 from public.profiles where id=p_user) or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then raise exception 'influencer_kind'; end if;
  select * into d from public.studio_influencer_training_drafts where id=p_draft and user_id=p_user for update;
  if not found or d.state<>'prepared' then raise exception 'influencer_draft'; end if;
  if p_kind='train' then
   if p_model is not null or p_prompt is not null then raise exception 'influencer_plan'; end if;
   charge:=1000;cap:=2400000;
  else
   if p_prompt is null or length(btrim(p_prompt)) not between 1 and 1000 or not exists(select 1 from public.studio_influencer_jobs x where x.id=p_model and x.user_id=p_user and x.draft_id=p_draft and x.kind='train' and x.state='settled') then raise exception 'influencer_model'; end if;
   charge:=100;cap:=50000;
  end if;
  if exists(select 1 from public.studio_influencer_jobs where state in ('reserved','claimed','submitted','review')) then raise exception 'influencer_single_inflight'; end if;
  select coalesce(sum(cap_micro_usd),0) into committed from public.studio_influencer_jobs where kind=p_kind and claimed_at>=now()-interval '24 hours';
  if committed+cap>(case when p_kind='train' then 2400000 else 200000 end) then raise exception 'influencer_daily_cap'; end if;
 elsif p_action='claim' then
  if j.state<>'reserved' or j.expires_at<=now() then raise exception 'influencer_claim'; end if;
  if not exists(select 1 from public.studio_influencer_training_drafts where id=j.draft_id and user_id=p_user and state='prepared') then raise exception 'influencer_draft'; end if;
 elsif p_action='submit' then
  if j.state<>'claimed' or p_task is null then raise exception 'influencer_submit'; end if;
  update public.studio_influencer_jobs set state='submitted',request_id=p_task,updated_at=now() where id=p_id;
  return jsonb_build_object('state','submitted');
 elsif p_action='cancel' then
  if j.state<>'reserved' or j.claimed_at is not null then raise exception 'influencer_cancel'; end if;
 elsif p_action in ('settle','fail') then
  if j.state<>'submitted' or p_task is null or p_task is distinct from j.request_id or p_cost is null or p_cost<0 or p_cost>j.cap_micro_usd or coalesce(p_receipt,'')!~'^[a-f0-9]{64}$' then raise exception 'influencer_receipt'; end if;
  if p_action='fail' then
   if p_cost<>0 then raise exception 'influencer_charged_failure'; end if;
  else
   if p_cost<=0 or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 1024 and 250000000 or p_manifest is null or jsonb_typeof(p_manifest)<>'array' or jsonb_array_length(p_manifest) not between 1 and 32 then raise exception 'influencer_artifact'; end if;
   if (j.kind='train' and (p_weight_url is null or length(p_weight_url)>2048 or p_weight_url!~'^https://([a-z0-9-]+[.])*fal[.]media/')) or (j.kind='image' and p_weight_url is not null) then raise exception 'influencer_weight_scope'; end if;
   if exists(select 1 from jsonb_array_elements(p_manifest) x where not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-private' and o.name=x->>'path' and o.name like p_user::text||'/influencer-model/'||p_id::text||'/%' and o.metadata->>'size'=x->>'bytes')) then raise exception 'influencer_storage'; end if;
   if (select coalesce(sum((x->>'bytes')::bigint),0) from jsonb_array_elements(p_manifest) x)<>p_bytes then raise exception 'influencer_manifest'; end if;
  end if;
 end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.balance is null or w.reserved is null or w.reserved<0 or w.balance<w.reserved or w.current_subscription_credits is null or w.rolled_over_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.bonus_credits+w.topup_credits then raise exception 'influencer_wallet'; end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action in ('reserve','claim','settle') and ((w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)) then raise exception 'influencer_credit_expired'; end if;
 if p_action='reserve' then
  if w.balance-w.reserved<charge then raise exception 'influencer_credits'; end if;
  insert into public.studio_influencer_jobs(id,user_id,draft_id,kind,model_job_id,prompt,credits,cap_micro_usd,credit_period) values(p_id,p_user,p_draft,p_kind,p_model,p_prompt,charge,cap,period);
  update public.credit_balances set reserved=reserved+charge,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',charge,'studio-influencer:'||p_id::text);
  return jsonb_build_object('state','reserved','credits',charge);
 end if;
 if w.reserved<j.credits or j.credit_period is distinct from period then raise exception 'influencer_wallet_period'; end if;
 if p_action='claim' then
  update public.studio_influencer_jobs set state='claimed',claimed_at=now(),updated_at=now() where id=p_id;
  return jsonb_build_object('state','claimed');
 end if;
 if p_action in ('cancel','fail') then
  update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
  update public.studio_influencer_jobs set state='cancelled',actual_micro_usd=p_cost,receipt_hash=p_receipt,updated_at=now() where id=p_id;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',j.credits,'studio-influencer:'||p_id::text);
  return jsonb_build_object('state','cancelled');
 end if;
 n:=j.credits;k:=least(n,w.rolled_over_credits);w.rolled_over_credits:=w.rolled_over_credits-k;n:=n-k;k:=least(n,w.current_subscription_credits);w.current_subscription_credits:=w.current_subscription_credits-k;n:=n-k;k:=least(n,w.bonus_credits);w.bonus_credits:=w.bonus_credits-k;n:=n-k;k:=least(n,w.topup_credits);w.topup_credits:=w.topup_credits-k;n:=n-k;
 if n<>0 then raise exception 'influencer_wallet_review'; end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 update public.studio_influencer_jobs set state='settled',actual_micro_usd=p_cost,receipt_hash=p_receipt,artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_manifest=p_manifest,provider_weight_url=p_weight_url,updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-influencer:'||p_id::text);
 return jsonb_build_object('state','settled','credits',j.credits);
end;
$fn$;
revoke all on function public.studio_influencer_transition(uuid,uuid,text,uuid,text,uuid,text,uuid,integer,text,text,bigint,jsonb,text) from public,anon,authenticated;
grant execute on function public.studio_influencer_transition(uuid,uuid,text,uuid,text,uuid,text,uuid,integer,text,text,bigint,jsonb,text) to service_role;
