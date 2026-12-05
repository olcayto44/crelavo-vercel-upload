-- Isolated test database only. Trusted server verifies actual bytes and provider invoice independently.
alter table public.studio_video_test_reservations drop constraint studio_video_test_reservations_state_check;
alter table public.studio_video_test_reservations add constraint studio_video_test_reservations_state_check check(state in ('reserved','cancelled','reconcile_required','settled'));
create table public.studio_video_test_artifacts (
 reservation_id uuid primary key references public.studio_video_test_reservations(id),
 user_id uuid not null references auth.users(id),
 task_id text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 byte_length bigint not null check(byte_length between 32 and 52428800),
 object_path text not null unique,
 width int not null,height int not null,video_seconds numeric not null,audio_seconds numeric not null,
 created_at timestamptz not null default now()
);
create table public.studio_video_test_cost_proofs (
 reservation_id uuid primary key references public.studio_video_test_reservations(id),
 task_id text not null unique,
 actual_micro_usd bigint not null check(actual_micro_usd between 1 and 2400000),
 evidence_ref text not null unique check(length(btrim(evidence_ref)) between 10 and 160),
 created_at timestamptz not null default now()
);
alter table public.studio_video_test_artifacts enable row level security;
alter table public.studio_video_test_cost_proofs enable row level security;
revoke all on public.studio_video_test_artifacts,public.studio_video_test_cost_proofs from public,anon,authenticated;
grant select,insert on public.studio_video_test_artifacts,public.studio_video_test_cost_proofs to service_role;
create function public.studio_video_test_record(p_user uuid,p_id uuid,p_task text,p_sha text,p_bytes bigint,p_width int,p_height int,p_video numeric,p_audio numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;a public.studio_video_test_artifacts%rowtype;path text;
begin
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' or not exists(select 1 from public.studio_video_test_attempts k where k.reservation_id=p_id and k.user_id=p_user and k.task_id=p_task and k.state='finished_review') then raise exception 'studio_video_artifact_unverified';end if;
 if p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and 52428800 or p_video is null or p_audio is null or abs(p_video-r.duration)>0.5 or abs(p_audio-r.duration)>0.5 or p_width is null or p_height is null or (p_width,p_height) is distinct from (case when r.aspect='16:9' then 1920 else 1080 end,case when r.aspect='9:16' then 1920 else 1080 end) then raise exception 'studio_video_quality_unverified';end if;
 path:=p_user::text||'/'||p_id::text||'/'||p_sha||'.mp4';
 insert into public.studio_video_test_artifacts(reservation_id,user_id,task_id,sha256,byte_length,object_path,width,height,video_seconds,audio_seconds) values(p_id,p_user,p_task,p_sha,p_bytes,path,p_width,p_height,p_video,p_audio) on conflict(reservation_id) do nothing;
 select * into a from public.studio_video_test_artifacts where reservation_id=p_id;
 if (a.user_id,a.task_id,a.sha256,a.byte_length,a.width,a.height,a.video_seconds,a.audio_seconds) is distinct from (p_user,p_task,p_sha,p_bytes,p_width,p_height,p_video,p_audio) then raise exception 'studio_video_artifact_conflict';end if;
 return path;
end $$;
create function public.studio_video_test_settle(p_user uuid,p_id uuid,p_task text,p_sha text,p_actual bigint,p_evidence text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;w public.credit_balances%rowtype;proof public.studio_video_test_cost_proofs%rowtype;n int;rr int;cc int;bb int;tt int;k int;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'studio_video_reservation_unverified';end if;
 if not exists(select 1 from public.studio_video_test_artifacts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.sha256=p_sha) then raise exception 'studio_video_artifact_unverified';end if;
 if r.state='settled' then
 select * into proof from public.studio_video_test_cost_proofs where reservation_id=p_id;
 if not found or (proof.task_id,proof.actual_micro_usd,proof.evidence_ref) is distinct from (p_task,p_actual,p_evidence) then raise exception 'studio_video_settlement_conflict';end if;
 return jsonb_build_object('state','settled','idempotent',true);end if;
 if r.state<>'reserved' or p_actual is null or p_actual<=0 or p_evidence is null or not exists(select 1 from public.studio_video_test_attempts a join public.studio_video_test_releases l on l.reservation_id=a.reservation_id and l.request_hash=a.request_hash and l.user_id=a.user_id where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='finished_review' and a.reported_credits=r.duration*16 and p_actual<=l.max_micro_usd and p_actual=r.estimated_micro_usd) then raise exception 'studio_video_cost_review_required';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
 update public.studio_video_test_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'studio_video_wallet_unverified';end if;
 insert into public.studio_video_test_cost_proofs values(p_id,p_task,p_actual,p_evidence,now());
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-test:'||p_id::text);
 update public.studio_video_test_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','idempotent',false,'credits',r.credits);
end $$;
revoke all on function public.studio_video_test_record(uuid,uuid,text,text,bigint,int,int,numeric,numeric),public.studio_video_test_settle(uuid,uuid,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.studio_video_test_record(uuid,uuid,text,text,bigint,int,int,numeric,numeric),public.studio_video_test_settle(uuid,uuid,text,text,bigint,text) to service_role;
create policy studio_video_test_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'studio-video-test-private') with check(bucket_id<>'studio-video-test-private');
