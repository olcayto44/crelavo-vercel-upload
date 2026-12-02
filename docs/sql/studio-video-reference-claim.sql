-- Isolated test only. Reference approval must precede staging and claim.
create table public.studio_video_reference_bindings (
 reservation_id uuid primary key references public.studio_video_test_reservations(id),
 user_id uuid not null references auth.users(id),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 refs jsonb not null check(jsonb_typeof(refs)='array' and jsonb_array_length(refs) between 1 and 20),
 created_at timestamptz not null default now(),
 staged_until timestamptz,
 cleaned_at timestamptz
);
alter table public.studio_video_reference_bindings enable row level security;
revoke all on public.studio_video_reference_bindings from public,anon,authenticated;
grant select,insert,update on public.studio_video_reference_bindings to service_role;
create function public.studio_video_bind_reference(p_user uuid,p_id uuid,p_quote text,p_plan text,p_request text,p_refs jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;b public.studio_video_reference_bindings%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' or r.quote_hash<>p_quote or exists(select 1 from public.studio_video_test_attempts where reservation_id=p_id) then raise exception 'reference_hold_unverified';end if;
 if p_refs is null or jsonb_typeof(p_refs)<>'array' or jsonb_array_length(p_refs) not between 1 and 20 or p_plan is null or p_request is null then raise exception 'reference_binding_invalid';end if;
 if exists(select 1 from jsonb_array_elements(p_refs) ref where not exists(select 1 from public.studio_video_resolve_reference(p_user,(ref->>'itemId')::uuid,(ref->>'version')::int,(ref->>'mediaId')::uuid) a where a.sha256=ref->>'sha256' and a.role=ref->>'role' and a.kind=ref->>'kind' and a.mime=ref->>'mime' and a.bytes=(ref->>'bytes')::bigint and a.duration_ms is not distinct from (ref->>'durationMs')::int)) then raise exception 'reference_rights_changed';end if;
 if (select count(distinct ref->>'mediaId') from jsonb_array_elements(p_refs) ref)<>jsonb_array_length(p_refs) or (select sum((ref->>'bytes')::bigint) from jsonb_array_elements(p_refs) ref)>52428800 then raise exception 'reference_binding_invalid';end if;
 select * into b from public.studio_video_reference_bindings where reservation_id=p_id;
 if found then
 if (b.user_id,b.quote_hash,b.plan_hash,b.request_hash,b.refs) is distinct from (p_user,p_quote,p_plan,p_request,p_refs) then raise exception 'reference_binding_conflict';end if;
 return false;end if;
 insert into public.studio_video_reference_bindings(reservation_id,user_id,quote_hash,plan_hash,request_hash,refs) values(p_id,p_user,p_quote,p_plan,p_request,p_refs);
 return true;
end $$;
create or replace function public.studio_video_test_claim(p_user uuid,p_id uuid,p_quote text,p_request text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;t public.studio_video_test_tariffs%rowtype;w public.credit_balances%rowtype;l public.studio_video_test_releases%rowtype;
begin
 if p_user is null or p_id is null or p_quote is null or p_request is null then raise exception 'video_claim_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.quote_hash<>p_quote or r.state<>'reserved' then raise exception 'video_hold_unverified';end if;
 if exists(select 1 from public.studio_video_reference_bindings where reservation_id=p_id) then raise exception 'reference_claim_required';end if;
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

create function public.studio_video_reference_claim(p_user uuid,p_id uuid,p_quote text,p_request text,p_plan text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;t public.studio_video_test_tariffs%rowtype;w public.credit_balances%rowtype;l public.studio_video_test_releases%rowtype;
begin
 if p_user is null or p_id is null or p_quote is null or p_request is null then raise exception 'video_claim_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.quote_hash<>p_quote or r.state<>'reserved' then raise exception 'video_hold_unverified';end if;
 if not exists(select 1 from public.studio_video_reference_bindings b where b.reservation_id=p_id and b.user_id=p_user and b.plan_hash=p_plan and b.request_hash=p_request and b.quote_hash=p_quote and b.staged_until>now()+interval '60 seconds') then raise exception 'reference_binding_unverified';end if;
 if exists(select 1 from public.studio_video_reference_bindings b cross join lateral jsonb_array_elements(b.refs) ref where b.reservation_id=p_id and not exists(select 1 from public.studio_video_resolve_reference(p_user,(ref->>'itemId')::uuid,(ref->>'version')::int,(ref->>'mediaId')::uuid) a where a.sha256=ref->>'sha256' and a.role=ref->>'role' and a.kind=ref->>'kind' and a.mime=ref->>'mime' and a.bytes=(ref->>'bytes')::bigint and a.duration_ms is not distinct from (ref->>'durationMs')::int)) then raise exception 'reference_rights_changed';end if;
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

revoke all on function public.studio_video_bind_reference(uuid,uuid,text,text,text,jsonb),public.studio_video_reference_claim(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_video_bind_reference(uuid,uuid,text,text,text,jsonb),public.studio_video_reference_claim(uuid,uuid,text,text,text) to service_role;
