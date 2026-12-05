-- Runtime service role remains read-only on policy; advisory dispatch lock serializes admission and claim.
create or replace function public.studio_video_live_claim(p_user uuid,p_id uuid,p_quote text,p_request text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;t public.studio_video_live_tariffs%rowtype;w public.credit_balances%rowtype;l public.studio_video_live_releases%rowtype; policy public.studio_video_customer_policy%rowtype; scope text; used bigint; inflight bigint;
begin
 if p_user is null or p_id is null or p_quote is null or p_request is null then raise exception 'video_claim_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-customer-dispatch-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found or r.quote_hash<>p_quote or r.state<>'reserved' then raise exception 'video_hold_unverified';end if;
 if exists(select 1 from public.studio_video_live_attempts where reservation_id=p_id) then return false;end if;
 if r.tariff_version='magi2-owner-pilot-v1' then scope:='owner_pilot';
 elsif r.tariff_version='magi2-customer-v1' and r.pack_id='controlled_1080p_video_test' and r.duration=4 and r.estimated_micro_usd=320000 and r.credits=600 then
  scope:='customer';
  select * into policy from public.studio_video_customer_policy where singleton;
  if not found or not policy.enabled then raise exception 'video_customer_disabled';end if;
  select coalesce(sum(x.estimated_micro_usd),0) into used from public.studio_video_live_attempts a join public.studio_video_live_reservations x on x.id=a.reservation_id where a.dispatch_scope='customer' and a.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
  select count(*) into inflight from public.studio_video_live_attempts a join public.studio_video_live_reservations x on x.id=a.reservation_id where a.dispatch_scope='customer' and x.state in ('reserved','reconcile_required');
  if used+r.estimated_micro_usd>policy.max_daily_micro_usd then raise exception 'video_customer_daily_limit';end if;
  if inflight>=policy.max_inflight then raise exception 'video_customer_capacity';end if;
 else raise exception 'video_tariff_scope_unverified';end if;
 select * into l from public.studio_video_live_releases where reservation_id=p_id and user_id=p_user and quote_hash=p_quote and request_hash=p_request and expires_at>now() for update;
 if not found or l.max_micro_usd<r.estimated_micro_usd then raise exception 'video_release_unverified';end if;
 select * into t from public.studio_video_live_tariffs where version=r.tariff_version and pack_id=r.pack_id and credits=r.credits and enabled for share;
 if not found or t.max_micro_usd<r.estimated_micro_usd then raise exception 'video_tariff_unapproved';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'video_wallet_reconcile_required';end if;
 insert into public.studio_video_live_attempts(reservation_id,user_id,request_hash,state,dispatch_scope) values(p_id,p_user,p_request,'claimed',scope);
 return true;
end $$;
create or replace function public.studio_video_live_enqueue(p_user uuid,p_id uuid,p_quote text,p_tariff text,p_pack text,p_duration int,p_aspect text,p_prompt text,p_request text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; l public.studio_video_live_releases%rowtype; t public.studio_video_live_tariffs%rowtype; policy public.studio_video_customer_policy%rowtype; committed bigint; queued bigint;
begin
 if p_request is null or p_request !~ '^[a-f0-9]{64}$' then raise exception 'video_request_hash_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-owner-pilot-v1',0));
 if p_tariff='magi2-owner-pilot-v1' and (p_duration<>4 or p_pack<>'controlled_1080p_video_test' or exists(select 1 from public.studio_video_live_attempts where reservation_id<>p_id) or exists(select 1 from public.studio_video_live_reservations where id<>p_id and state in ('reserved','reconcile_required','settled'))) then raise exception 'video_single_pilot_limit';end if;
 if p_tariff<>'magi2-owner-pilot-v1' then
  if p_tariff is distinct from 'magi2-customer-v1' or p_duration is distinct from 4 or p_pack is distinct from 'controlled_1080p_video_test' or not exists(select 1 from public.studio_video_customer_policy where singleton and enabled) then raise exception 'video_customer_disabled';end if;
 end if;
 if p_tariff='magi2-customer-v1' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-customer-dispatch-v1',0));
  select * into policy from public.studio_video_customer_policy where singleton;
  if not found or not policy.enabled then raise exception 'video_customer_disabled';end if;
  if not exists(select 1 from public.studio_video_live_reservations where id=p_id) then
   select coalesce(sum(x.estimated_micro_usd),0) into committed from public.studio_video_live_attempts a join public.studio_video_live_reservations x on x.id=a.reservation_id where a.dispatch_scope='customer' and a.created_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
   select coalesce(sum(x.estimated_micro_usd),0) into queued from public.studio_video_live_reservations x where x.tariff_version='magi2-customer-v1' and x.state='reserved' and not exists(select 1 from public.studio_video_live_attempts a where a.reservation_id=x.id);
   if committed+queued+320000>policy.max_daily_micro_usd then raise exception 'video_customer_daily_limit';end if;
  end if;
 end if;
 -- A duplicate client approval must never extend the original dispatch deadline.
 select * into t from public.studio_video_live_tariffs where version=p_tariff and pack_id=p_pack and enabled for share;
 if not found then raise exception 'video_tariff_unapproved';end if;
 r:=public.studio_video_live_reserve(p_user,p_id,p_quote,p_tariff,p_pack,p_duration,p_aspect,p_prompt);
 if r->>'state'<>'reserved' then return r;end if;
 insert into public.studio_video_live_releases(reservation_id,user_id,quote_hash,request_hash,max_micro_usd,evidence_ref,expires_at)
 values(p_id,p_user,p_quote,p_request,t.max_micro_usd,t.evidence_ref,now()+interval '15 minutes') on conflict(reservation_id) do nothing;
 select * into l from public.studio_video_live_releases where reservation_id=p_id;
 if (l.user_id,l.quote_hash,l.request_hash) is distinct from (p_user,p_quote,p_request) then raise exception 'video_release_conflict';end if;
 return r||jsonb_build_object('queued',true);
end $$;
revoke all on function public.studio_video_live_claim(uuid,uuid,text,text),public.studio_video_live_enqueue(uuid,uuid,text,text,text,int,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_claim(uuid,uuid,text,text),public.studio_video_live_enqueue(uuid,uuid,text,text,text,int,text,text,text) to service_role;
