-- A single, explicit test slot. General customer admission remains disabled.
begin;
create or replace function public.studio_runway_customer_pilot_transition(p_user uuid,p_id uuid,p_action text,p_hash text,p_prompt text default null)
returns jsonb language plpgsql security definer set search_path='' as $pilot$
declare v jsonb; r jsonb; exp timestamptz;
begin
 if p_id is distinct from 'c0f2d1a3-0ab3-4e3d-94b6-b5c560bb41f1'::uuid or p_action not in ('reserve','claim') or p_user is null then raise exception 'runway_pilot_scope';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-runway-customer-v1',0));
 select value into v from public.platform_configs where key='runway_customer_pilot_20261210' for update;
 if v is null or v->>'state' is distinct from 'prepared' or v->>'owner' is distinct from p_user::text or v->>'maxMicroUSD' is distinct from '600000' then raise exception 'runway_pilot_approval';end if;
 exp:=(v->>'expiresAt')::timestamptz;
 if exp is null or exp<=now() or exp>now()+interval '30 minutes' then raise exception 'runway_pilot_expired';end if;
 if not exists(select 1 from auth.users where id=p_user and email='runway-customer-acceptance-20261210@example.com' and email_confirmed_at is not null and raw_app_meta_data->>'crelavo_fixture'='runway-customer-acceptance-v1') then raise exception 'runway_pilot_fixture';end if;
 if not exists(select 1 from public.studio_runway_customer_policy where singleton and not enabled and credits=1200 and cap_micro_usd=600000 and daily_micro_usd=1200000) or exists(select 1 from public.studio_runway_customer_jobs where id<>p_id and state in ('reserved','claimed','submitted','reconcile_required')) then raise exception 'runway_pilot_policy';end if;
 if p_action='reserve' and (p_prompt is distinct from 'A cobalt blue ceramic mug slowly rotates on an ivory tabletop, soft daylight.' or exists(select 1 from public.studio_runway_customer_jobs where id=p_id)) then raise exception 'runway_pilot_once';end if;
 if p_action='claim' and not exists(select 1 from public.studio_runway_customer_jobs where id=p_id and user_id=p_user and plan_hash=p_hash and state='reserved') then raise exception 'runway_pilot_claim';end if;
 -- The original transition's policy row is enabled only within this transaction,
 -- under its own admission lock. Other transactions see the closed policy.
 update public.studio_runway_customer_policy set enabled=true where singleton;
 r:=public.studio_runway_customer_transition(p_user,p_id,p_action,p_hash,p_prompt);
 update public.studio_runway_customer_policy set enabled=false where singleton;
 return r;
end $pilot$;
revoke all on function public.studio_runway_customer_pilot_transition(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_runway_customer_pilot_transition(uuid,uuid,text,text,text) to service_role;
commit;
