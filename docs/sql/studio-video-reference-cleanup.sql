-- Server-only staging/cleanup state transitions; no direct storage schema writes.
alter table public.studio_video_reference_bindings add column cleanup_started_at timestamptz;
create function public.studio_video_reference_mark_staged(p_user uuid,p_id uuid,p_plan text,p_until timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare b public.studio_video_reference_bindings%rowtype;r public.studio_video_test_reservations%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' then raise exception 'reference_hold_unverified';end if;
 select * into b from public.studio_video_reference_bindings where reservation_id=p_id and user_id=p_user and plan_hash=p_plan for update;
 if not found or b.cleanup_started_at is not null or b.staged_until is not null or r.quote_hash<>b.quote_hash or p_until is null or p_until<=now()+interval '60 seconds' or p_until>now()+interval '5 minutes' or exists(select 1 from public.studio_video_test_attempts where reservation_id=p_id) then raise exception 'reference_stage_unverified';end if;
 update public.studio_video_reference_bindings set staged_until=p_until where reservation_id=p_id;
 return true;
end $$;
create function public.studio_video_reference_begin_cleanup(p_user uuid,p_id uuid,p_plan text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare b public.studio_video_reference_bindings%rowtype;r public.studio_video_test_reservations%rowtype;a public.studio_video_test_attempts%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'reference_hold_unverified';end if;
 select * into b from public.studio_video_reference_bindings where reservation_id=p_id and user_id=p_user and plan_hash=p_plan for update;
 if not found then raise exception 'reference_binding_unverified';end if;
 if b.cleaned_at is not null then return false;end if;
 if b.cleanup_started_at is not null then return true;end if;
 select * into a from public.studio_video_test_attempts where reservation_id=p_id;
 if found then
  if a.state not in ('finished_review','failed_review') then raise exception 'reference_cleanup_provider_review_required';end if;
 elsif r.state<>'cancelled' and (b.staged_until is null or b.staged_until>now()) then raise exception 'reference_cleanup_not_due';end if;
 update public.studio_video_reference_bindings set cleanup_started_at=now(),staged_until=null where reservation_id=p_id;
 return true;
end $$;
create function public.studio_video_reference_finish_cleanup(p_user uuid,p_id uuid,p_plan text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.studio_video_reference_bindings set cleaned_at=coalesce(cleaned_at,now()) where reservation_id=p_id and user_id=p_user and plan_hash=p_plan and cleanup_started_at is not null and staged_until is null;
 return found;
end $$;
revoke all on function public.studio_video_reference_mark_staged(uuid,uuid,text,timestamptz),public.studio_video_reference_begin_cleanup(uuid,uuid,text),public.studio_video_reference_finish_cleanup(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.studio_video_reference_mark_staged(uuid,uuid,text,timestamptz),public.studio_video_reference_begin_cleanup(uuid,uuid,text),public.studio_video_reference_finish_cleanup(uuid,uuid,text) to service_role;
