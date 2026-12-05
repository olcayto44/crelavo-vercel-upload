-- Test project only. Provider attempts remain separate from Business allowances.
create table public.studio_video_test_releases (
 reservation_id uuid primary key references public.studio_video_test_reservations(id),
 user_id uuid not null references auth.users(id),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 max_micro_usd bigint not null check(max_micro_usd between 320000 and 2400000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null,
 check(expires_at>approved_at and expires_at<=approved_at+interval '15 minutes')
);
create table public.studio_video_test_attempts (
 reservation_id uuid primary key references public.studio_video_test_reservations(id),
 user_id uuid not null references auth.users(id),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 task_id text unique check(task_id ~ '^[A-Za-z0-9_-]{1,200}$'),
 state text not null check(state in ('claimed','accepted','submission_unknown','finished_review','failed_review')),
 reported_credits numeric check(reported_credits between 0 and 100000000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((state in ('claimed','submission_unknown') and task_id is null) or (state in ('accepted','finished_review','failed_review') and task_id is not null))
);
alter table public.studio_video_test_releases enable row level security;
alter table public.studio_video_test_attempts enable row level security;
revoke all on public.studio_video_test_releases,public.studio_video_test_attempts from public,anon,authenticated;
grant select,insert,update on public.studio_video_test_releases,public.studio_video_test_attempts to service_role;
create function public.studio_video_test_claim(p_user uuid,p_id uuid,p_quote text,p_request text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;t public.studio_video_test_tariffs%rowtype;w public.credit_balances%rowtype;l public.studio_video_test_releases%rowtype;
begin
 if p_user is null or p_id is null or p_quote is null or p_request is null then raise exception 'video_claim_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.quote_hash<>p_quote or r.state<>'reserved' then raise exception 'video_hold_unverified';end if;
 if exists(select 1 from public.studio_video_test_attempts where reservation_id=p_id) then return false;end if;
 select * into l from public.studio_video_test_releases where reservation_id=p_id and user_id=p_user and quote_hash=p_quote and request_hash=p_request and expires_at>now() for update;
 if not found or l.max_micro_usd<r.estimated_micro_usd then raise exception 'video_release_unverified';end if;
 select * into t from public.studio_video_test_tariffs where version=r.tariff_version and pack_id=r.pack_id and credits=r.credits and enabled for share;
 if not found or t.max_micro_usd<r.estimated_micro_usd then raise exception 'video_tariff_unapproved';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'video_wallet_reconcile_required';end if;
 insert into public.studio_video_test_attempts(reservation_id,user_id,request_hash,state) values(p_id,p_user,p_request,'claimed');
 return true;
end $$;
create function public.studio_video_test_observe(p_user uuid,p_id uuid,p_request text,p_state text,p_task text,p_credits numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare a public.studio_video_test_attempts%rowtype;
begin
 select * into a from public.studio_video_test_attempts where reservation_id=p_id and user_id=p_user and request_hash=p_request for update;
 if not found then raise exception 'video_attempt_unverified';end if;
 if p_state is null or p_state not in ('accepted','submission_unknown','finished_review','failed_review') then raise exception 'video_observation_invalid';end if;
 if a.state=p_state and a.task_id is not distinct from p_task and a.reported_credits is not distinct from p_credits then return a.state;end if;
 if not ((a.state='claimed' and p_state='accepted' and p_task is not null and p_credits is null) or (a.state='claimed' and p_state='submission_unknown' and p_task is null and p_credits is null) or (a.state='accepted' and p_state in ('finished_review','failed_review') and p_task=a.task_id)) then raise exception 'video_observation_conflict';end if;
 update public.studio_video_test_attempts set state=p_state,task_id=p_task,reported_credits=p_credits,updated_at=now() where reservation_id=p_id;
 return p_state;
end $$;
create or replace function public.studio_video_test_cancel(p_user uuid,p_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'video_reservation_not_found';end if;
 if exists(select 1 from public.studio_video_test_attempts a where a.reservation_id=r.id) then return jsonb_build_object('id',r.id,'state','provider_review');end if;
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

revoke all on function public.studio_video_test_claim(uuid,uuid,text,text),public.studio_video_test_observe(uuid,uuid,text,text,text,numeric),public.studio_video_test_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_video_test_claim(uuid,uuid,text,text),public.studio_video_test_observe(uuid,uuid,text,text,text,numeric),public.studio_video_test_cancel(uuid,uuid) to service_role;
