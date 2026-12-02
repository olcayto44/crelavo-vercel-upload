-- Test only: one non-reusable staging token. No automatic takeover of ambiguous/abandoned writers.
alter table public.studio_video_reference_bindings add column stage_token uuid, add column stage_started_at timestamptz, add column stage_finished_at timestamptz;
create function public.studio_video_reference_begin_stage(p_user uuid,p_id uuid,p_plan text,p_token uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;b public.studio_video_reference_bindings%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' or p_token is null then raise exception 'reference_hold_unverified';end if;
 select * into b from public.studio_video_reference_bindings where reservation_id=p_id and user_id=p_user and plan_hash=p_plan for update;
 if not found or b.quote_hash<>r.quote_hash or b.cleanup_started_at is not null or b.staged_until is not null or exists(select 1 from public.studio_video_test_attempts where reservation_id=p_id) then raise exception 'reference_stage_unverified';end if;
 if b.stage_token is not null then return false;end if;
 update public.studio_video_reference_bindings set stage_token=p_token,stage_started_at=now() where reservation_id=p_id;
 return true;
end $$;
drop function public.studio_video_reference_mark_staged(uuid,uuid,text,timestamptz);
create function public.studio_video_reference_mark_staged(p_user uuid,p_id uuid,p_plan text,p_token uuid,p_until timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;b public.studio_video_reference_bindings%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' then raise exception 'reference_hold_unverified';end if;
 select * into b from public.studio_video_reference_bindings where reservation_id=p_id and user_id=p_user and plan_hash=p_plan for update;
 if not found or b.stage_token is distinct from p_token or p_token is null or b.stage_finished_at is not null or b.cleanup_started_at is not null or b.staged_until is not null or r.quote_hash<>b.quote_hash or p_until is null or p_until<=now()+interval '60 seconds' or p_until>now()+interval '5 minutes' or exists(select 1 from public.studio_video_test_attempts where reservation_id=p_id) then raise exception 'reference_stage_unverified';end if;
 update public.studio_video_reference_bindings set staged_until=p_until,stage_finished_at=now() where reservation_id=p_id;
 return true;
end $$;
create or replace function public.studio_video_reference_begin_cleanup(p_user uuid,p_id uuid,p_plan text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare b public.studio_video_reference_bindings%rowtype;r public.studio_video_test_reservations%rowtype;a public.studio_video_test_attempts%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'reference_hold_unverified';end if;
 select * into b from public.studio_video_reference_bindings where reservation_id=p_id and user_id=p_user and plan_hash=p_plan for update;
 if not found then raise exception 'reference_binding_unverified';end if;
 if b.stage_token is not null and b.stage_finished_at is null then raise exception 'reference_stage_review_required';end if;
 if b.cleaned_at is not null then return false;end if;
 if b.cleanup_started_at is not null then return true;end if;
 select * into a from public.studio_video_test_attempts where reservation_id=p_id;
 if found then
  if a.state not in ('finished_review','failed_review') then raise exception 'reference_cleanup_provider_review_required';end if;
 elsif r.state<>'cancelled' and (b.staged_until is null or b.staged_until>now()) then raise exception 'reference_cleanup_not_due';end if;
 update public.studio_video_reference_bindings set cleanup_started_at=now(),staged_until=null where reservation_id=p_id;
 return true;
end $$;

create or replace function public.studio_video_test_cancel(p_user uuid,p_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'video_reservation_not_found';end if;
 if exists(select 1 from public.studio_video_test_attempts a where a.reservation_id=r.id) then return jsonb_build_object('id',r.id,'state','provider_review');end if;
 if exists(select 1 from public.studio_video_reference_bindings b where b.reservation_id=r.id and b.stage_token is not null and b.stage_finished_at is null) then return jsonb_build_object('id',r.id,'state','reference_stage_review');end if;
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


revoke all on function public.studio_video_reference_begin_stage(uuid,uuid,text,uuid),public.studio_video_reference_mark_staged(uuid,uuid,text,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.studio_video_reference_begin_stage(uuid,uuid,text,uuid),public.studio_video_reference_mark_staged(uuid,uuid,text,uuid,timestamptz) to service_role;
