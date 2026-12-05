
-- Test-environment release candidate. No provider dispatch is performed by these functions.
create table public.business_creative_video_budgets (
 term_id uuid not null,
 user_id uuid not null,
 period_index integer not null check(period_index between 0 and 11),
 cap_micro_usd bigint not null check(cap_micro_usd between 1 and 100000000000),
 evidence_ref text not null check(length(evidence_ref) between 1 and 160),
 primary key(term_id,period_index),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id) on delete restrict
);
create table public.business_creative_video_jobs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 reservation_id uuid not null unique references public.business_creative_reservations(id),
 term_id uuid not null,
 period_index integer not null check(period_index between 0 and 11),
 request_key text not null check(length(request_key) between 1 and 160),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 model_id text not null check(model_id='magi-2'),
 duration integer not null check(duration between 4 and 30),
 aspect text not null check(aspect in ('16:9','9:16','1:1')),
 estimate_micro_usd bigint not null check(estimate_micro_usd=duration::bigint*80000),
 actual_micro_usd bigint check(actual_micro_usd>=0),
 evidence_ref text,
 state text not null default 'reserved' check(state in ('reserved','reconciliation_required','delivered','failed')),
 created_at timestamptz not null default now(),
 unique(user_id,request_key),
 foreign key(term_id,period_index) references public.business_creative_video_budgets(term_id,period_index),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id),
 check((state in ('reserved','reconciliation_required') and actual_micro_usd is null) or (state in ('delivered','failed') and actual_micro_usd is not null and evidence_ref is not null))
);
alter table public.business_creative_video_budgets enable row level security;
alter table public.business_creative_video_jobs enable row level security;
revoke all on public.business_creative_video_budgets,public.business_creative_video_jobs from public,anon,authenticated;
grant select,insert,update on public.business_creative_video_budgets,public.business_creative_video_jobs to service_role;
create function public.business_reserve_video_job(p_user uuid,p_term uuid,p_key text,p_hash text,p_duration integer,p_aspect text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 t public.business_creative_terms%rowtype;
 b public.business_creative_video_budgets%rowtype;
 j public.business_creative_video_jobs%rowtype;
 idx integer; reserved_cost bigint; reservation uuid; job uuid; cost bigint;
begin
 if p_user is null or p_term is null or p_key is null or length(p_key) not between 1 and 160 or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_duration is null or p_duration not between 4 and 30 or p_aspect is null or p_aspect not in ('16:9','9:16','1:1') then raise exception 'invalid_video_request';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into t from public.business_creative_terms where id=p_term and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() then raise exception 'creative_term_inactive';end if;
 if (t.package_id='starter' and p_duration not between 5 and 10) or (t.package_id='growth' and p_duration not between 10 and 15) or (t.package_id='premium' and p_duration not between 15 and 30) then raise exception 'creative_duration_outside_package';end if;
 idx:=case t.billing when 'annual' then least(11,floor(extract(epoch from(now()-t.starts_at))/2592000)::integer) else 0 end;
 select * into j from public.business_creative_video_jobs where user_id=p_user and request_key=p_key;
 if found then
  if j.term_id<>p_term or j.period_index<>idx or j.quote_hash<>p_hash or j.duration<>p_duration or j.aspect<>p_aspect then raise exception 'creative_video_request_conflict';end if;
  return j.id;
 end if;
 select * into b from public.business_creative_video_budgets where term_id=p_term and user_id=p_user and period_index=idx for update;
 if not found then raise exception 'creative_video_budget_unapproved';end if;
 cost:=p_duration::bigint*80000;
 select coalesce(sum(coalesce(actual_micro_usd,estimate_micro_usd)),0)::bigint into reserved_cost from public.business_creative_video_jobs where term_id=p_term and period_index=idx;
 if reserved_cost+cost>b.cap_micro_usd then raise exception 'creative_video_cost_limit';end if;
 reservation:=public.business_reserve_creative(p_user,p_term,'video:'||p_key,0,1,p_duration);
 insert into public.business_creative_video_jobs(user_id,reservation_id,term_id,period_index,request_key,quote_hash,model_id,duration,aspect,estimate_micro_usd)
 values(p_user,reservation,p_term,idx,p_key,p_hash,'magi-2',p_duration,p_aspect,cost) returning id into job;
 return job;
end $$;
-- Caller must supply verified provider settlement and verified delivery evidence.
-- Uncertain provider outcome retains the reservation and estimated spend.
create function public.business_reconcile_video_job(p_user uuid,p_job uuid,p_outcome text,p_actual bigint,p_evidence text)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_video_jobs%rowtype;
begin
 if p_outcome is null or p_outcome not in ('unknown','delivered','failed') then raise exception 'invalid_video_outcome';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_video_jobs where id=p_job and user_id=p_user for update;
 if not found then raise exception 'creative_video_job_not_found';end if;
 if p_outcome='unknown' then
  if j.state not in ('reserved','reconciliation_required') then raise exception 'creative_video_settlement_conflict';end if;
  update public.business_creative_video_jobs set state='reconciliation_required' where id=j.id;
  return 'reconciliation_required';
 end if;
 if p_actual is null or p_actual<0 or p_actual>100000000000 or p_evidence is null or length(p_evidence) not between 1 and 160 then raise exception 'video_settlement_evidence_required';end if;
 if j.state in ('delivered','failed') then
  if j.state=p_outcome and j.actual_micro_usd=p_actual and j.evidence_ref=p_evidence then return j.state;end if;
  raise exception 'creative_video_settlement_conflict';
 end if;
 perform public.business_settle_creative(p_user,j.reservation_id,p_outcome='delivered');
 update public.business_creative_video_jobs set state=p_outcome,actual_micro_usd=p_actual,evidence_ref=p_evidence where id=j.id;
 return p_outcome;
end $$;
revoke all on function public.business_reserve_video_job(uuid,uuid,text,text,integer,text) from public,anon,authenticated;
revoke all on function public.business_reconcile_video_job(uuid,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.business_reserve_video_job(uuid,uuid,text,text,integer,text) to service_role;
grant execute on function public.business_reconcile_video_job(uuid,uuid,text,bigint,text) to service_role;
