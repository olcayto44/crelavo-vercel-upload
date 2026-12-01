
-- Staging-only provider attempt journal. Does not initiate a network request.
create table public.business_creative_video_attempts (
 job_id uuid primary key references public.business_creative_video_jobs(id) on delete restrict,
 provider text not null default 'poyo' check(provider='poyo'),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 provider_task_id text unique check(provider_task_id ~ '^[A-Za-z0-9_-]{1,200}$'),
 state text not null default 'claimed' check(state in ('claimed','accepted','submission_unknown','terminal_review')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(state not in ('accepted','terminal_review') or provider_task_id is not null)
);
alter table public.business_creative_video_attempts enable row level security;
revoke all on public.business_creative_video_attempts from public,anon,authenticated;
grant select,insert,update on public.business_creative_video_attempts to service_role;
create function public.business_claim_video_attempt(p_user uuid,p_job uuid,p_quote_hash text,p_request_hash text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_video_jobs%rowtype; t public.business_creative_terms%rowtype; b public.business_creative_video_budgets%rowtype; total bigint;
begin
 if p_user is null or p_job is null or p_quote_hash is null or p_request_hash is null or p_request_hash !~ '^[a-f0-9]{64}$' then raise exception 'invalid_attempt';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_video_jobs where id=p_job and user_id=p_user for update;
 if not found or j.quote_hash<>p_quote_hash or j.state<>'reserved' then raise exception 'creative_job_not_claimable';end if;
 select * into t from public.business_creative_terms where id=j.term_id and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() then raise exception 'creative_term_inactive';end if;
 if not exists(select 1 from public.business_creative_reservations r join public.business_creative_periods p on p.id=r.period_id where r.id=j.reservation_id and r.user_id=p_user and r.status='reserved' and p.term_id=t.id and p.period_index=j.period_index and p.starts_at<=now() and p.ends_at>now()) then raise exception 'creative_reservation_inactive';end if;
 select * into b from public.business_creative_video_budgets where term_id=t.id and period_index=j.period_index and user_id=p_user for update;
 if not found then raise exception 'creative_video_budget_unapproved';end if;
 select coalesce(sum(coalesce(actual_micro_usd,estimate_micro_usd)),0)::bigint into total from public.business_creative_video_jobs where term_id=t.id and period_index=j.period_index;
 if total>b.cap_micro_usd then raise exception 'creative_video_cost_limit';end if;
 insert into public.business_creative_video_attempts(job_id,request_hash) values(p_job,p_request_hash) on conflict(job_id) do nothing;
 return found;
end $$;
create function public.business_observe_video_attempt(p_user uuid,p_job uuid,p_observation text,p_task text)
returns text language plpgsql security invoker set search_path='' as $$
declare a public.business_creative_video_attempts%rowtype; j public.business_creative_video_jobs%rowtype;
begin
 if p_observation is null or p_observation not in ('accepted','submission_unknown','terminal_review') then raise exception 'invalid_observation';end if;
 if p_observation='submission_unknown' and p_task is not null then raise exception 'invalid_task';end if;
 if p_observation<>'submission_unknown' and (p_task is null or p_task !~ '^[A-Za-z0-9_-]{1,200}$') then raise exception 'invalid_task';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_video_jobs where id=p_job and user_id=p_user for update;
 if not found or j.state not in ('reserved','reconciliation_required') then raise exception 'creative_job_not_observable';end if;
 select * into a from public.business_creative_video_attempts where job_id=p_job for update;
 if not found then raise exception 'creative_attempt_not_found';end if;
 if a.state=p_observation and a.provider_task_id is not distinct from p_task then return a.state;end if;
 if a.state='terminal_review' or (a.provider_task_id is not null and a.provider_task_id is distinct from p_task) or (p_observation='terminal_review' and a.state<>'accepted') or (p_observation='submission_unknown' and a.state<>'claimed') then raise exception 'creative_attempt_conflict';end if;
 update public.business_creative_video_attempts set state=p_observation,provider_task_id=p_task,updated_at=now() where job_id=p_job;
 if p_observation in ('submission_unknown','terminal_review') then
 update public.business_creative_video_jobs set state='reconciliation_required' where id=p_job;
 end if;
 return p_observation;
end $$;
revoke all on function public.business_claim_video_attempt(uuid,uuid,text,text),public.business_observe_video_attempt(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.business_claim_video_attempt(uuid,uuid,text,text),public.business_observe_video_attempt(uuid,uuid,text,text) to service_role;
