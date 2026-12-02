
-- Exact single-job release for a supervised test worker. Never populate from a browser.
create table public.business_worker_releases (
 queue_id uuid primary key references public.business_media_queue(id),
 user_id uuid not null references auth.users(id),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 max_micro_usd bigint not null check(max_micro_usd between 1 and 2400000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null,
 claimed_at timestamptz,
 check(expires_at>approved_at and expires_at<=approved_at+interval '15 minutes')
);
alter table public.business_worker_releases enable row level security;
revoke all on public.business_worker_releases from public,anon,authenticated;
grant select,insert,update on public.business_worker_releases to service_role;
-- Existing hold remains the default. A release is not by itself a claim.
create or replace function public.business_guard_held_media()
returns trigger language plpgsql security invoker set search_path='' as $$
declare q public.business_media_queue%rowtype;
begin
 if TG_TABLE_NAME='business_creative_video_attempts' then
 select * into q from public.business_media_queue where video_job_id=new.job_id;
 else
 select * into q from public.business_media_queue where image_job_id=new.job_id;
 end if;
 if not found then return new;end if;
 if q.state<>'held_for_review' or not exists(select 1 from public.business_worker_releases r where r.queue_id=q.id and r.user_id=q.user_id and r.plan_hash=q.plan_hash and r.request_hash=new.request_hash and r.claimed_at is not null and r.expires_at>now()) then raise exception 'queue_dispatch_disabled';end if;
 return new;
end $$;
create function public.business_claim_released_media(p_user uuid,p_queue uuid,p_plan text,p_request text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare a jsonb; r public.business_worker_releases%rowtype; q public.business_media_queue%rowtype; ok boolean;
begin
 if p_user is null or p_queue is null or p_plan is null or p_request is null then raise exception 'invalid_worker_claim';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into r from public.business_worker_releases where queue_id=p_queue and user_id=p_user for update;
 if not found or r.plan_hash<>p_plan or r.request_hash<>p_request or r.expires_at<=now() then raise exception 'worker_release_unverified';end if;
 if r.claimed_at is not null then return false;end if;
 a:=public.business_preflight_held_media(p_user,p_queue);
 if a->>'planHash'<>p_plan or (a->>'estimate')::bigint>r.max_micro_usd then raise exception 'worker_release_cost_or_plan_changed';end if;
 select * into q from public.business_media_queue where id=p_queue and user_id=p_user;
 update public.business_worker_releases set claimed_at=now() where queue_id=p_queue;
 if q.kind='video' then
 ok:=public.business_claim_video_attempt(p_user,q.video_job_id,p_plan,p_request);
 else
 ok:=public.business_claim_image_attempt(p_user,q.image_job_id,p_plan,p_request,q.brief->'request'->>'aspect');
 end if;
 if ok is distinct from true then raise exception 'worker_claim_unconfirmed';end if;
 return true;
end $$;
revoke all on function public.business_claim_released_media(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.business_claim_released_media(uuid,uuid,text,text) to service_role;
