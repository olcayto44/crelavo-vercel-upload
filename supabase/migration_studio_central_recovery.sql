-- Recovery only. No provider submission and no inferred zero-cost outcome.
create table public.studio_central_recovery_status (
 lane text primary key check(lane in ('stage','expired_video','image_no_charge')),
 last_state text not null check(length(last_state) between 1 and 64),
 last_checked_at timestamptz not null default now(),
 checks bigint not null default 0 check(checks>=0),
 processed bigint not null default 0 check(processed>=0 and processed<=checks)
);
alter table public.studio_central_recovery_status enable row level security;
revoke all on public.studio_central_recovery_status from public,anon,authenticated,service_role;
grant select,insert,update on public.studio_central_recovery_status to service_role;
create function public.studio_central_recover_once(p_lane text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v record; s text:='idle'; n integer:=0; r jsonb;
begin
 if p_lane not in ('stage','expired_video','image_no_charge') or p_lane is null then raise exception 'invalid_lane';end if;
 -- Single transaction per lane. A concurrent caller does not start a second operation.
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('studio-central-recovery:'||p_lane,0)) then
 return jsonb_build_object('lane',p_lane,'state','busy','processed',0,'paidDispatch',false);
 end if;
 if p_lane='stage' then
 r:=public.studio_stage_reconcile_next();s:=r->>'state';n:=(r->>'processed')::integer;
 elsif p_lane='expired_video' then
 select a.id,a.user_id into v from public.studio_video_live_reservations a
 join public.studio_video_live_releases l on l.reservation_id=a.id and l.user_id=a.user_id and l.quote_hash=a.quote_hash
 where a.state='reserved' and l.expires_at<=now() and not exists(select 1 from public.studio_video_live_attempts x where x.reservation_id=a.id)
 order by l.expires_at,a.id limit 1;
 if found then
 r:=public.studio_video_live_cancel(v.user_id,v.id);s:=r->>'state';n:=case when s='cancelled' and r->>'idempotent' is distinct from 'true' then 1 else 0 end;
 end if;
 else
 select o.request_id,o.user_id,o.plan_hash,o.plan into v from public.studio_image_operations o
 join public.studio_image_no_charge_evidence e on e.request_id=o.request_id and e.provider_request_id=o.provider_request_id
 where o.state='reconcile_required' and o.receipt is null and o.artifact is null and o.actual_micro_usd is null
 and e.outcome='terminal_no_output_no_charge' and e.actual_micro_usd=0
 and not exists(select 1 from public.studio_image_cost_evidence c where c.request_id=o.request_id or c.provider_request_id=o.provider_request_id or c.evidence_ref=e.evidence_ref)
 order by o.updated_at,o.request_id limit 1 for update of o skip locked;
 if found then
 s:=public.studio_image_release_reviewed_failure(v.user_id,v.request_id,v.plan_hash,v.plan);n:=case when s='released' then 1 else 0 end;
 end if;
 end if;
 if s is null or s !~ '^[a-z_]{1,64}$' or n not in (0,1) then raise exception 'unconfirmed_recovery';end if;
 insert into public.studio_central_recovery_status(lane,last_state,last_checked_at,checks,processed)
 values(p_lane,s,now(),1,n) on conflict(lane) do update set last_state=excluded.last_state,last_checked_at=excluded.last_checked_at,
 checks=public.studio_central_recovery_status.checks+1,processed=public.studio_central_recovery_status.processed+n;
 return jsonb_build_object('lane',p_lane,'state',s,'processed',n,'paidDispatch',false);
end $$;
revoke all on function public.studio_central_recover_once(text) from public,anon,authenticated,service_role;
grant execute on function public.studio_central_recover_once(text) to service_role;
