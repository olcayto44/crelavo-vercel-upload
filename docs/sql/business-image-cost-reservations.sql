
-- Test-only Business image quota and cost ledger; distinct from Website pilot tariffs.
create table public.business_creative_image_tariffs (
 version text primary key check(version ~ '^business-image-01-[A-Za-z0-9._-]{1,46}$'),
 max_micro_usd integer not null check(max_micro_usd between 1 and 1000000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 enabled boolean not null default false
);
create table public.business_creative_image_budgets (
 term_id uuid not null, user_id uuid not null,
 period_index integer not null check(period_index between 0 and 11),
 cap_micro_usd bigint not null check(cap_micro_usd between 1 and 100000000000),
 tariff_version text not null references public.business_creative_image_tariffs(version),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 primary key(term_id,period_index),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id)
);
create table public.business_creative_image_jobs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null, term_id uuid not null, period_index integer not null,
 workspace_id uuid not null,
 reservation_id uuid not null unique references public.business_creative_reservations(id),
 request_key text not null check(length(request_key) between 1 and 150),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 tariff_version text not null references public.business_creative_image_tariffs(version),
 estimate_micro_usd bigint not null check(estimate_micro_usd between 1 and 1000000),
 actual_micro_usd bigint check(actual_micro_usd between 0 and 100000000000),
 evidence_ref text,
 state text not null default 'reserved' check(state in ('reserved','reconciliation_required','settled','failed')),
 created_at timestamptz not null default now(),
 unique(user_id,request_key),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id),
 foreign key(term_id,period_index) references public.business_creative_image_budgets(term_id,period_index),
 foreign key(workspace_id,user_id) references public.business_brand_workspaces(id,user_id),
 check((state in ('reserved','reconciliation_required') and actual_micro_usd is null and evidence_ref is null) or (state in ('settled','failed') and actual_micro_usd is not null and evidence_ref is not null))
);
alter table public.business_creative_image_tariffs enable row level security;
alter table public.business_creative_image_budgets enable row level security;
alter table public.business_creative_image_jobs enable row level security;
revoke all on public.business_creative_image_tariffs,public.business_creative_image_budgets,public.business_creative_image_jobs from public,anon,authenticated;
grant select,insert,update on public.business_creative_image_tariffs,public.business_creative_image_budgets,public.business_creative_image_jobs to service_role;
create function public.business_reserve_image_job(p_user uuid,p_term uuid,p_workspace uuid,p_key text,p_hash text,p_tariff text,p_max integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare t public.business_creative_terms%rowtype; b public.business_creative_image_budgets%rowtype; a public.business_creative_image_tariffs%rowtype; j public.business_creative_image_jobs%rowtype; idx integer; spent bigint; res uuid; result uuid;
begin
 if p_user is null or p_term is null or p_workspace is null or p_key is null or length(p_key) not between 1 and 150 or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_tariff is null or p_max is null or p_max not between 1 and 1000000 then raise exception 'invalid_image_request';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into t from public.business_creative_terms where id=p_term and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() then raise exception 'creative_term_inactive';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=p_workspace and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 idx:=case t.billing when 'annual' then least(11,floor(extract(epoch from(now()-t.starts_at))/2592000)::integer) else 0 end;
 select * into j from public.business_creative_image_jobs where user_id=p_user and request_key=p_key;
 if found then
 if j.term_id<>p_term or j.period_index<>idx or j.workspace_id<>p_workspace or j.plan_hash<>p_hash or j.tariff_version<>p_tariff or j.estimate_micro_usd<>p_max then raise exception 'creative_image_request_conflict';end if;
 return j.id;
 end if;
 select * into b from public.business_creative_image_budgets where term_id=p_term and period_index=idx and user_id=p_user for update;
 if not found or b.tariff_version<>p_tariff then raise exception 'creative_image_budget_unapproved';end if;
 select * into a from public.business_creative_image_tariffs where version=b.tariff_version for share;
 if not found or not a.enabled or a.max_micro_usd<>p_max then raise exception 'creative_image_tariff_changed';end if;
 select coalesce(sum(coalesce(actual_micro_usd,estimate_micro_usd)),0)::bigint into spent from public.business_creative_image_jobs where term_id=p_term and period_index=idx;
 if spent+p_max>b.cap_micro_usd then raise exception 'creative_image_cost_limit';end if;
 res:=public.business_reserve_creative(p_user,p_term,'image:'||p_key,1,0,0);
 insert into public.business_creative_image_jobs(user_id,term_id,period_index,workspace_id,reservation_id,request_key,plan_hash,tariff_version,estimate_micro_usd)
 values(p_user,p_term,idx,p_workspace,res,p_key,p_hash,p_tariff,p_max) returning id into result;
 return result;
end $$;
-- Only verified server-side cost/artifact evidence may eventually call settlement.
create function public.business_reconcile_image_job(p_user uuid,p_job uuid,p_outcome text,p_actual bigint,p_evidence text)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_image_jobs%rowtype;
begin
 if p_outcome is null or p_outcome not in ('unknown','settled','failed') then raise exception 'invalid_image_outcome';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_image_jobs where id=p_job and user_id=p_user for update;
 if not found then raise exception 'creative_image_job_not_found';end if;
 if p_outcome='unknown' then
 if j.state not in ('reserved','reconciliation_required') then raise exception 'creative_image_settlement_conflict';end if;
 update public.business_creative_image_jobs set state='reconciliation_required' where id=j.id;return 'reconciliation_required';
 end if;
 if p_actual is null or p_actual not between 0 and 100000000000 or p_evidence is null or length(btrim(p_evidence)) not between 10 and 160 then raise exception 'image_settlement_evidence_required';end if;
 if j.state in ('settled','failed') then
 if j.state=p_outcome and j.actual_micro_usd=p_actual and j.evidence_ref=p_evidence then return j.state;end if;
 raise exception 'creative_image_settlement_conflict';
 end if;
 perform public.business_settle_creative(p_user,j.reservation_id,p_outcome='settled');
 update public.business_creative_image_jobs set state=p_outcome,actual_micro_usd=p_actual,evidence_ref=p_evidence where id=j.id;
 return p_outcome;
end $$;
revoke all on function public.business_reserve_image_job(uuid,uuid,uuid,text,text,text,integer),public.business_reconcile_image_job(uuid,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.business_reserve_image_job(uuid,uuid,uuid,text,text,text,integer),public.business_reconcile_image_job(uuid,uuid,text,bigint,text) to service_role;
