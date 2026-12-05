
-- Test-only combined media cap. Does not approve prices or dispatch.
create table public.business_creative_media_budgets (
 term_id uuid not null, user_id uuid not null,
 period_index integer not null check(period_index between 0 and 11),
 cap_micro_usd bigint not null check(cap_micro_usd between 1 and 100000000000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 primary key(term_id,period_index),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id)
);
alter table public.business_creative_media_budgets enable row level security;
revoke all on public.business_creative_media_budgets from public,anon,authenticated;
grant select,insert,update on public.business_creative_media_budgets to service_role;
create function public.business_check_media_budget(p_user uuid,p_term uuid,p_period integer,p_add bigint)
returns void language plpgsql security invoker set search_path='' as $$
declare cap bigint; used numeric;
begin
 if p_user is null or p_term is null or p_period is null or p_add is null or p_add<0 then raise exception 'invalid_media_budget_request';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select cap_micro_usd into cap from public.business_creative_media_budgets where term_id=p_term and user_id=p_user and period_index=p_period for update;
 if not found then raise exception 'creative_media_budget_unapproved';end if;
 select coalesce(sum(cost),0) into used from (
 select coalesce(actual_micro_usd,estimate_micro_usd) as cost from public.business_creative_video_jobs where term_id=p_term and period_index=p_period
 union all
 select coalesce(actual_micro_usd,estimate_micro_usd) as cost from public.business_creative_image_jobs where term_id=p_term and period_index=p_period
 ) costs;
 if used+p_add>cap then raise exception 'creative_media_cost_limit';end if;
end $$;
create function public.business_guard_new_media_job()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform public.business_check_media_budget(new.user_id,new.term_id,new.period_index,new.estimate_micro_usd);
 return new;
end $$;
create trigger business_video_combined_budget before insert on public.business_creative_video_jobs for each row execute function public.business_guard_new_media_job();
create trigger business_image_combined_budget before insert on public.business_creative_image_jobs for each row execute function public.business_guard_new_media_job();
-- Recheck combined actual+reserved cost immediately before a video provider claim.
create function public.business_guard_media_attempt()
returns trigger language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_video_jobs%rowtype;
begin
 select * into j from public.business_creative_video_jobs where id=new.job_id;
 if not found then raise exception 'creative_video_job_not_found';end if;
 perform public.business_check_media_budget(j.user_id,j.term_id,j.period_index,0);
 return new;
end $$;
create trigger business_video_attempt_combined_budget before insert on public.business_creative_video_attempts for each row execute function public.business_guard_media_attempt();
revoke all on function public.business_check_media_budget(uuid,uuid,integer,bigint),public.business_guard_new_media_job(),public.business_guard_media_attempt() from public,anon,authenticated;
grant execute on function public.business_check_media_budget(uuid,uuid,integer,bigint),public.business_guard_new_media_job(),public.business_guard_media_attempt() to service_role;
