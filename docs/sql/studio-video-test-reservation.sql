-- Isolated test candidate. No provider dispatch or debit. Do not apply to production without wallet concurrency/rollover acceptance.
create table public.studio_video_test_tariffs (
 version text primary key check(version ~ '^[a-zA-Z0-9._-]{1,64}$'),
 pack_id text not null check(pack_id in ('controlled_1080p_video_test','premium_video')),
 credits integer not null check(credits between 1 and 100000),
 max_micro_usd bigint not null check(max_micro_usd between 320000 and 2400000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 enabled boolean not null default false,
 check((pack_id='controlled_1080p_video_test' and credits=600) or (pack_id='premium_video' and credits=3300))
);
create table public.studio_video_test_reservations (
 id uuid primary key,
 user_id uuid not null references auth.users(id),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 tariff_version text not null references public.studio_video_test_tariffs(version),
 pack_id text not null,
 credits integer not null check(credits>0),
 duration integer not null check(duration between 4 and 30),
 aspect text not null check(aspect in ('16:9','9:16','1:1')),
 prompt text not null check(length(btrim(prompt)) between 1 and 1500),
 estimated_micro_usd bigint not null check(estimated_micro_usd=duration*80000),
 state text not null check(state in ('reserved','cancelled','reconcile_required')),
 credit_period jsonb not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index studio_video_test_reservations_owner on public.studio_video_test_reservations(user_id,created_at desc);
-- One outstanding test reservation per owner until explicit cancellation.
create unique index studio_video_test_one_hold on public.studio_video_test_reservations(user_id) where state in ('reserved','reconcile_required');
alter table public.studio_video_test_tariffs enable row level security;
alter table public.studio_video_test_reservations enable row level security;
revoke all on public.studio_video_test_tariffs,public.studio_video_test_reservations from public,anon,authenticated;
grant select,insert,update on public.studio_video_test_tariffs,public.studio_video_test_reservations to service_role;
create function public.studio_video_test_reserve(p_user uuid,p_id uuid,p_hash text,p_tariff text,p_pack text,p_duration int,p_aspect text,p_prompt text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t public.studio_video_test_tariffs%rowtype; r public.studio_video_test_reservations%rowtype; w public.credit_balances%rowtype;
begin
 if p_user is null or p_id is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_tariff is null or p_pack is null or p_duration is null or p_duration not between 4 and 30 or p_aspect is null or p_aspect not in ('16:9','9:16','1:1') or p_prompt is null or length(btrim(p_prompt)) not between 1 and 1500 then raise exception 'video_reservation_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id for update;
 if found then
  if r.user_id<>p_user or r.quote_hash<>p_hash or r.tariff_version<>p_tariff or r.pack_id<>p_pack or r.duration<>p_duration or r.aspect<>p_aspect or r.prompt<>p_prompt then raise exception 'video_reservation_conflict';end if;
  return jsonb_build_object('id',r.id,'state',r.state,'credits',r.credits,'idempotent',true);
 end if;
 select * into t from public.studio_video_test_tariffs where version=p_tariff and pack_id=p_pack and enabled for share;
 if not found or t.max_micro_usd<p_duration*80000 then raise exception 'video_tariff_unapproved';end if;
 if exists(select 1 from public.studio_video_test_reservations where user_id=p_user and state in ('reserved','reconcile_required')) then raise exception 'video_existing_hold';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found then raise exception 'video_wallet_missing';end if;
 if least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<w.reserved or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits then raise exception 'video_wallet_reconcile_required';end if;
 if (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'video_wallet_period_expired';end if;
 if w.balance-w.reserved<t.credits then return jsonb_build_object('state','insufficient','available',w.balance-w.reserved,'required',t.credits,'shortfall',t.credits-w.balance+w.reserved);end if;
 insert into public.studio_video_test_reservations(id,user_id,quote_hash,tariff_version,pack_id,credits,duration,aspect,prompt,estimated_micro_usd,state,credit_period)
 values(p_id,p_user,p_hash,p_tariff,p_pack,t.credits,p_duration,p_aspect,p_prompt,p_duration*80000,'reserved',jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at));
 update public.credit_balances set reserved=reserved+t.credits,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',t.credits,'studio-video-test:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','reserved','credits',t.credits,'idempotent',false);
end $$;
create function public.studio_video_test_cancel(p_user uuid,p_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'video_reservation_not_found';end if;
 if r.state<>'reserved' then return jsonb_build_object('id',r.id,'state',r.state,'idempotent',true);end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) then
 update public.studio_video_test_reservations set state='reconcile_required',updated_at=now() where id=p_id;
 return jsonb_build_object('id',p_id,'state','reconcile_required');
 end if;
 update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
 update public.studio_video_test_reservations set state='cancelled',updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-test:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','cancelled','released',r.credits);
end $$;
revoke all on function public.studio_video_test_reserve(uuid,uuid,text,text,text,int,text,text),public.studio_video_test_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_video_test_reserve(uuid,uuid,text,text,text,int,text,text),public.studio_video_test_cancel(uuid,uuid) to service_role;
