-- Additive isolated Space Design wallet; authorization and provider proof remain server-side.
-- Does not enable tariffs, public checkout or modify Studio balances.
begin;
do $$begin
 if exists(select 1 from public.space_design_jobs where state not in ('captured','refunded')) or exists(select 1 from public.space_design_tariffs where enabled) then raise exception 'space_cutover_requires_review';end if;
end$$;
create table public.space_billing_catalog(
 plan_id text primary key,product_id text not null,subtotal_cents integer not null check(subtotal_cents>0),monthly_credits integer not null check(monthly_credits>0),installments integer not null check(installments in(1,12)),term_days integer not null check(term_days in(30,365)),renewing boolean not null,
 check((renewing and installments=1 and term_days=30) or (not renewing and installments=12 and term_days=365))
);
insert into public.space_billing_catalog values
 ('plan_PAr3Yz7nATKEt','prod_op9yfuGevb5BV',1900,1500,1,30,true),('plan_peD4N1UQ7RmVa','prod_op9yfuGevb5BV',17100,1500,12,365,false),
 ('plan_y7vYdMfDfBhBM','prod_IdLlfW4OV51sh',4900,4500,1,30,true),('plan_SLe1ao3Q5pwdc','prod_IdLlfW4OV51sh',44100,4500,12,365,false),
 ('plan_NCeOF2UDGxCB5','prod_aMUbSeywdLDus',9900,10000,1,30,true),('plan_K31GT883msa3P','prod_aMUbSeywdLDus',89100,10000,12,365,false);
create table public.space_billing_bindings (
 id uuid primary key,user_id uuid not null references public.profiles(id),plan_id text not null references public.space_billing_catalog(plan_id),
 checkout_id text unique check(checkout_id ~ '^ch_[A-Za-z0-9_-]{3,156}$'),membership_id text unique check(membership_id ~ '^mem_[A-Za-z0-9_-]{3,156}$'),
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '30 minutes',check(expires_at>created_at)
);
create index space_billing_bindings_user on public.space_billing_bindings(user_id,expires_at);
create table public.space_billing_terms(
 payment_id text primary key check(payment_id ~ '^pay_[A-Za-z0-9_-]{3,156}$'), binding_id uuid not null references public.space_billing_bindings(id),membership_id text not null check(membership_id ~ '^mem_[A-Za-z0-9_-]{3,156}$'),user_id uuid not null references public.profiles(id),plan_id text not null references public.space_billing_catalog(plan_id),
 subtotal_cents integer not null check(subtotal_cents>0),total_cents integer not null check(total_cents>=subtotal_cents),
 paid_at timestamptz not null,starts_at timestamptz not null,ends_at timestamptz not null,status text not null default 'active' check(status in ('active','held')),
 check(starts_at<=paid_at and paid_at<ends_at),unique(membership_id,starts_at)
);
create index space_billing_terms_user on public.space_billing_terms(user_id,starts_at,ends_at);
create table public.space_billing_grants(
 payment_id text not null references public.space_billing_terms(payment_id),installment integer not null check(installment between 1 and 12),available_at timestamptz not null,credits integer not null check(credits>0),primary key(payment_id,installment)
);
create table public.space_billing_reservations(
 job_id uuid primary key references public.space_design_jobs(id),payment_id text not null references public.space_billing_terms(payment_id),user_id uuid not null references public.profiles(id),credits integer not null check(credits>0),state text not null default 'reserved' check(state in ('reserved','captured','refunded')),created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index space_billing_reservations_term on public.space_billing_reservations(payment_id,state);
create table public.space_billing_adverse(
 event_id text primary key check(length(event_id) between 1 and 250),event_type text not null check(event_type in ('refund.created','dispute.created','payment.failed','membership.deactivated')),payment_id text check(payment_id ~ '^pay_[A-Za-z0-9_-]{3,156}$'),membership_id text check(membership_id ~ '^mem_[A-Za-z0-9_-]{3,156}$'),created_at timestamptz not null default now(),
 check(payment_id is not null or membership_id is not null)
);
create index space_billing_adverse_payment on public.space_billing_adverse(payment_id);
create index space_billing_adverse_membership on public.space_billing_adverse(membership_id);
alter table public.space_billing_catalog enable row level security;
alter table public.space_billing_bindings enable row level security;
alter table public.space_billing_terms enable row level security;
alter table public.space_billing_grants enable row level security;
alter table public.space_billing_reservations enable row level security;
alter table public.space_billing_adverse enable row level security;
revoke all on public.space_billing_catalog,public.space_billing_bindings,public.space_billing_terms,public.space_billing_grants,public.space_billing_reservations,public.space_billing_adverse from public,anon,authenticated,service_role;
grant select on public.space_billing_catalog to service_role;
grant select,insert,update on public.space_billing_bindings,public.space_billing_terms,public.space_billing_reservations to service_role;
grant select,insert on public.space_billing_grants,public.space_billing_adverse to service_role;

create function public.space_billing_claim_checkout(p_user uuid,p_binding uuid,p_plan text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_user is null or p_binding is null or not exists(select 1 from public.space_billing_catalog where plan_id=p_plan) then raise exception 'invalid_binding';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-user:'||p_user::text,0));
 if exists(select 1 from public.space_billing_terms where user_id=p_user and ends_at>now()) or exists(select 1 from public.space_billing_bindings where user_id=p_user and expires_at>now()) then return false;end if;
 insert into public.space_billing_bindings(id,user_id,plan_id) values(p_binding,p_user,p_plan) on conflict (id) do nothing;
 return found;
end$$;
create function public.space_billing_register_paid(p_user uuid,p_binding uuid,p_checkout text,p_payment text,p_membership text,p_plan text,p_subtotal integer,p_total integer,p_start timestamptz,p_end timestamptz,p_paid timestamptz,p_renewal boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare c public.space_billing_catalog%rowtype;b public.space_billing_bindings%rowtype;old public.space_billing_terms%rowtype;
begin
 if p_user is null or p_binding is null or coalesce(p_payment,'') !~ '^pay_[A-Za-z0-9_-]{3,156}$' or coalesce(p_membership,'') !~ '^mem_[A-Za-z0-9_-]{3,156}$' or p_renewal is null or p_start is null or p_end is null or p_paid is null or not pg_catalog.isfinite(p_start) or not pg_catalog.isfinite(p_end) or not pg_catalog.isfinite(p_paid) then raise exception 'invalid_scope';end if;
 select * into c from public.space_billing_catalog where plan_id=p_plan;
 if not found or p_subtotal is distinct from c.subtotal_cents or p_total is null or p_total<p_subtotal or p_end<>p_start+c.term_days*interval '24 hours' or p_start>p_paid or p_paid>=p_end or p_paid>now() or (p_renewal and not c.renewing) then raise exception 'plan_price_or_period_mismatch';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-payment:'||p_payment,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-membership:'||p_membership,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-user:'||p_user::text,0));
 select * into b from public.space_billing_bindings where id=p_binding for update;
 if not found or b.user_id<>p_user or b.plan_id<>p_plan or b.checkout_id is null then raise exception 'binding_mismatch';end if;
 select * into old from public.space_billing_terms where payment_id=p_payment for update;
 if found then
  if (old.user_id,old.binding_id,old.membership_id,old.plan_id,old.subtotal_cents,old.total_cents,old.starts_at,old.ends_at,old.paid_at) is distinct from (p_user,p_binding,p_membership,p_plan,p_subtotal,p_total,p_start,p_end,p_paid) then raise exception 'payment_conflict';end if;
  return case when old.status='active' then 'already_registered' else 'held' end;
 end if;
 if p_end<=now() then raise exception 'term_expired';end if;
 if exists(select 1 from public.space_billing_adverse a where a.payment_id=p_payment or a.membership_id=p_membership and (a.event_type='membership.deactivated' or a.payment_id is null)) then raise exception 'reversal_review';end if;
 if p_renewal then
  if b.membership_id is distinct from p_membership or not exists(select 1 from public.space_billing_terms t where t.binding_id=b.id and t.membership_id=p_membership and t.ends_at=p_start and t.status='active') then raise exception 'renewal_unbound';end if;
 else
  if b.membership_id is not null or b.checkout_id is distinct from p_checkout or p_paid<b.created_at or p_paid>b.expires_at then raise exception 'checkout_unbound';end if;
  update public.space_billing_bindings set membership_id=p_membership where id=b.id;
 end if;
 if exists(select 1 from public.space_billing_terms t where t.user_id=p_user and t.starts_at<p_end and p_start<t.ends_at) then raise exception 'overlapping_term';end if;
 insert into public.space_billing_terms(payment_id,binding_id,membership_id,user_id,plan_id,subtotal_cents,total_cents,paid_at,starts_at,ends_at) values(p_payment,b.id,p_membership,p_user,p_plan,p_subtotal,p_total,p_paid,p_start,p_end);
 insert into public.space_billing_grants(payment_id,installment,available_at,credits) select p_payment,i,p_start+(i-1)*interval '720 hours',c.monthly_credits from pg_catalog.generate_series(1,c.installments) i;
 return 'registered';
end$$;
create function public.space_billing_hold(p_event_id text,p_event text,p_payment text,p_membership text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer:=0; prior public.space_billing_adverse%rowtype;owner uuid;
begin
 if p_payment is not null then perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-payment:'||p_payment,0));end if;
 if p_membership is not null then perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-membership:'||p_membership,0));end if;
 for owner in select distinct t.user_id from public.space_billing_terms t where (p_payment is not null and t.payment_id=p_payment) or (p_membership is not null and t.membership_id=p_membership) order by t.user_id loop
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-user:'||owner::text,0));
 end loop;
 insert into public.space_billing_adverse(event_id,event_type,payment_id,membership_id) values(p_event_id,p_event,p_payment,p_membership) on conflict(event_id) do nothing;
 if not found then select * into prior from public.space_billing_adverse where event_id=p_event_id;if (prior.event_type,prior.payment_id,prior.membership_id) is distinct from (p_event,p_payment,p_membership) then raise exception 'event_conflict';end if;return 0;end if;
 -- A failed renewal does not cancel an earlier paid term; the failed payment itself is held.
 update public.space_billing_terms set status='held' where status='active' and (payment_id=p_payment or membership_id=p_membership and (p_event='membership.deactivated' or p_payment is null and p_event in('refund.created','dispute.created')));
 get diagnostics n=row_count;
 return n;
end$$;
create function public.space_billing_balance(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce((select jsonb_build_object('paymentId',t.payment_id,'planId',t.plan_id,'endsAt',t.ends_at,'granted',g.credits,'reserved',r.reserved,'captured',r.captured,'available',greatest(g.credits-r.reserved-r.captured,0))
 from public.space_billing_terms t cross join lateral(select coalesce(sum(credits),0) credits from public.space_billing_grants where payment_id=t.payment_id and available_at<=now()) g
 cross join lateral(select coalesce(sum(credits) filter(where state='reserved'),0) reserved,coalesce(sum(credits) filter(where state='captured'),0) captured from public.space_billing_reservations where payment_id=t.payment_id) r
 where t.user_id=p_user and t.status='active' and t.starts_at<=now() and t.ends_at>now()
 limit 1),jsonb_build_object('granted',0,'reserved',0,'captured',0,'available',0))
$$;
create or replace function public.space_design_wallet_transition(p_user uuid,p_job uuid,p_action text,p_hash text,p_product text default null,p_sha text default null,p_units integer default 1)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.space_design_jobs%rowtype;t public.space_design_tariffs%rowtype;r public.space_billing_reservations%rowtype;term public.space_billing_terms%rowtype;existing boolean;w jsonb;artifact text;charge bigint;
begin
 if p_user is null or p_job is null or coalesce(p_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_action,'') not in ('reserve','claim','capture','refund','reconcile') then raise exception 'invalid_scope';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-user:'||p_user::text,0));
 select * into j from public.space_design_jobs where id=p_job for update;existing:=found;
 if existing and (j.user_id<>p_user or j.request_hash<>p_hash) then raise exception 'job_conflict';end if;
 if existing and p_action='reserve' then if j.action is distinct from p_product then raise exception 'job_conflict';end if;return jsonb_build_object('state',j.state,'credits',j.credits,'idempotent',true);end if;
 if not existing and p_action<>'reserve' then raise exception 'job_missing';end if;
 if existing and j.state in ('captured','refunded') then
  if (p_action='capture' and j.state='captured' and j.artifact_sha=p_sha) or (p_action='refund' and j.state='refunded') then return jsonb_build_object('state',j.state,'idempotent',true);end if;
  raise exception 'terminal_conflict';
 end if;
 if p_action='reserve' then
  select * into t from public.space_design_tariffs where action=p_product and enabled for share;
  if not found then raise exception 'tariff_disabled';end if;
  if p_units is null or p_units<1 or p_units>24 or (p_product<>'presentation' and p_units<>1) then raise exception 'invalid_units';end if;
  charge:=t.credits::bigint*p_units;if charge<1 or charge>2147483647 then raise exception 'invalid_charge';end if;
  w:=public.space_billing_balance(p_user);if coalesce((w->>'available')::bigint,0)<charge then raise exception 'insufficient_credits';end if;
  insert into public.space_design_jobs(id,user_id,action,request_hash,credits,state,credit_period) values(p_job,p_user,p_product,p_hash,charge,'reserved',jsonb_build_object('spacePaymentId',w->>'paymentId'));
  insert into public.space_billing_reservations(job_id,payment_id,user_id,credits) values(p_job,w->>'paymentId',p_user,charge);
  return jsonb_build_object('state','reserved','credits',charge);
 end if;
 select * into r from public.space_billing_reservations where job_id=p_job for update;
 if not found or r.user_id<>p_user or r.credits<>j.credits or r.state<>'reserved' or j.credit_period->>'spacePaymentId' is distinct from r.payment_id then raise exception 'wallet_review';end if;
 if p_action='reconcile' then
  if j.state<>'claimed' then raise exception 'reconcile_denied';end if;
  update public.space_design_jobs set state='reconcile_required',updated_at=now() where id=p_job;
  return jsonb_build_object('state','reconcile_required');
 end if;
 if p_action='refund' then
  if j.state<>'reserved' then raise exception 'claimed_job_requires_reconciliation';end if;
  update public.space_billing_reservations set state='refunded',updated_at=now() where job_id=p_job;
  update public.space_design_jobs set state='refunded',updated_at=now() where id=p_job;
  return jsonb_build_object('state','refunded');
 end if;
 select * into term from public.space_billing_terms where payment_id=r.payment_id;
 if not found or term.user_id<>p_user or term.status<>'active' or term.starts_at>now() or term.ends_at<=now() then raise exception 'wallet_period_review';end if;
 if p_action='claim' then
  if j.state<>'reserved' or not exists(select 1 from public.space_design_tariffs where action=j.action and enabled) then raise exception 'claim_denied';end if;
  update public.space_design_jobs set state='claimed',updated_at=now() where id=p_job;
  return jsonb_build_object('state','claimed');
 end if;
 if j.state<>'claimed' or not j.quality_approved or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' then raise exception 'capture_denied';end if;
 if not exists(select 1 from public.space_design_quality_evidence e where e.job_id=p_job and e.artifact_sha=p_sha) then raise exception 'artifact_quality_evidence_missing';end if;
 artifact:='space-design/'||p_user::text||'/'||p_job::text||'/'||p_sha;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-final-private' and o.name=artifact) then raise exception 'private_artifact_missing';end if;
 update public.space_billing_reservations set state='captured',updated_at=now() where job_id=p_job;
 update public.space_design_jobs set state='captured',artifact_sha=p_sha,artifact_path=artifact,updated_at=now() where id=p_job;
 return jsonb_build_object('state','captured','credits',j.credits);
end$$;
create or replace function public.space_design_release_failed(p_user uuid,p_job uuid,p_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.space_design_jobs%rowtype;r public.space_billing_reservations%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-billing-user:'||p_user::text,0));
 select * into j from public.space_design_jobs where id=p_job for update;
 if not found or j.user_id is distinct from p_user or j.request_hash is distinct from p_hash then raise exception 'job_scope_invalid';end if;
 if j.state='refunded' then return jsonb_build_object('state','refunded','idempotent',true);end if;
 if j.state<>'reconcile_required' or not exists(select 1 from public.space_design_failure_evidence where job_id=p_job) then raise exception 'failure_not_verified';end if;
 select * into r from public.space_billing_reservations where job_id=p_job for update;
 if not found or r.user_id<>p_user or r.credits<>j.credits or r.state<>'reserved' or j.credit_period->>'spacePaymentId' is distinct from r.payment_id then raise exception 'wallet_review';end if;
 update public.space_billing_reservations set state='refunded',updated_at=now() where job_id=p_job;
 update public.space_design_jobs set state='refunded',updated_at=now() where id=p_job;
 return jsonb_build_object('state','refunded','released',j.credits);
end$$;
revoke all on function public.space_billing_claim_checkout(uuid,uuid,text),public.space_billing_register_paid(uuid,uuid,text,text,text,text,integer,integer,timestamptz,timestamptz,timestamptz,boolean),public.space_billing_hold(text,text,text,text),public.space_billing_balance(uuid) from public,anon,authenticated,service_role;
grant execute on function public.space_billing_claim_checkout(uuid,uuid,text),public.space_billing_register_paid(uuid,uuid,text,text,text,text,integer,integer,timestamptz,timestamptz,timestamptz,boolean),public.space_billing_hold(text,text,text,text),public.space_billing_balance(uuid) to service_role;
revoke all on function public.space_design_wallet_transition(uuid,uuid,text,text,text,text,integer),public.space_design_release_failed(uuid,uuid,text) from public,anon,authenticated;
-- Preserve existing service-role grants and downstream lease/quality checks.
commit;
