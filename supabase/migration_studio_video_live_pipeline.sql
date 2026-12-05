-- Production candidate: isolated schema adapted, no enabled tariffs or release rows seeded. All customer access via server.
create table public.studio_video_live_tariffs (
 version text primary key check(version ~ '^[a-zA-Z0-9._-]{1,64}$'),
 pack_id text not null check(pack_id in ('controlled_1080p_video_test','premium_video')),
 credits integer not null check(credits between 1 and 100000),
 max_micro_usd bigint not null check(max_micro_usd between 320000 and 2400000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 enabled boolean not null default false,
 check((pack_id='controlled_1080p_video_test' and credits=600) or (pack_id='premium_video' and credits=3300))
);
create table public.studio_video_live_reservations (
 id uuid primary key,
 user_id uuid not null references auth.users(id),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 tariff_version text not null references public.studio_video_live_tariffs(version),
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
create index studio_video_live_reservations_owner on public.studio_video_live_reservations(user_id,created_at desc);
create unique index studio_video_live_one_hold on public.studio_video_live_reservations(user_id) where state in ('reserved','reconcile_required');
alter table public.studio_video_live_tariffs enable row level security;
alter table public.studio_video_live_reservations enable row level security;
revoke all on public.studio_video_live_tariffs,public.studio_video_live_reservations from public,anon,authenticated;
grant select,insert,update on public.studio_video_live_tariffs,public.studio_video_live_reservations to service_role;
create function public.studio_video_live_reserve(p_user uuid,p_id uuid,p_hash text,p_tariff text,p_pack text,p_duration int,p_aspect text,p_prompt text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t public.studio_video_live_tariffs%rowtype; r public.studio_video_live_reservations%rowtype; w public.credit_balances%rowtype;
begin
 if p_user is null or p_id is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_tariff is null or p_pack is null or p_duration is null or p_duration not between 4 and 30 or p_aspect is null or p_aspect not in ('16:9','9:16','1:1') or p_prompt is null or length(btrim(p_prompt)) not between 1 and 1500 then raise exception 'video_reservation_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id for update;
 if found then
  if r.user_id<>p_user or r.quote_hash<>p_hash or r.tariff_version<>p_tariff or r.pack_id<>p_pack or r.duration<>p_duration or r.aspect<>p_aspect or r.prompt<>p_prompt then raise exception 'video_reservation_conflict';end if;
  return jsonb_build_object('id',r.id,'state',r.state,'credits',r.credits,'idempotent',true);
 end if;
 select * into t from public.studio_video_live_tariffs where version=p_tariff and pack_id=p_pack and enabled for share;
 if not found or t.max_micro_usd<p_duration*80000 then raise exception 'video_tariff_unapproved';end if;
 if exists(select 1 from public.studio_video_live_reservations where user_id=p_user and state in ('reserved','reconcile_required')) then raise exception 'video_existing_hold';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found then raise exception 'video_wallet_missing';end if;
 if least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<w.reserved or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits then raise exception 'video_wallet_reconcile_required';end if;
 if (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'video_wallet_period_expired';end if;
 if w.balance-w.reserved<t.credits then return jsonb_build_object('state','insufficient','available',w.balance-w.reserved,'required',t.credits,'shortfall',t.credits-w.balance+w.reserved);end if;
 insert into public.studio_video_live_reservations(id,user_id,quote_hash,tariff_version,pack_id,credits,duration,aspect,prompt,estimated_micro_usd,state,credit_period)
 values(p_id,p_user,p_hash,p_tariff,p_pack,t.credits,p_duration,p_aspect,p_prompt,p_duration*80000,'reserved',jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at));
 update public.credit_balances set reserved=reserved+t.credits,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',t.credits,'studio-video-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','reserved','credits',t.credits,'idempotent',false);
end $$;
create function public.studio_video_live_cancel(p_user uuid,p_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'video_reservation_not_found';end if;
 if r.state<>'reserved' then return jsonb_build_object('id',r.id,'state',r.state,'idempotent',true);end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) then
 update public.studio_video_live_reservations set state='reconcile_required',updated_at=now() where id=p_id;
 return jsonb_build_object('id',p_id,'state','reconcile_required');
 end if;
 update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
 update public.studio_video_live_reservations set state='cancelled',updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','cancelled','released',r.credits);
end $$;
revoke all on function public.studio_video_live_reserve(uuid,uuid,text,text,text,int,text,text),public.studio_video_live_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_video_live_reserve(uuid,uuid,text,text,text,int,text,text),public.studio_video_live_cancel(uuid,uuid) to service_role;

create table public.studio_video_live_releases (
 reservation_id uuid primary key references public.studio_video_live_reservations(id),
 user_id uuid not null references auth.users(id),
 quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 max_micro_usd bigint not null check(max_micro_usd between 320000 and 2400000),
 evidence_ref text not null check(length(btrim(evidence_ref)) between 10 and 160),
 approved_at timestamptz not null default now(),
 expires_at timestamptz not null,
 check(expires_at>approved_at and expires_at<=approved_at+interval '15 minutes')
);
create table public.studio_video_live_attempts (
 reservation_id uuid primary key references public.studio_video_live_reservations(id),
 user_id uuid not null references auth.users(id),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 task_id text unique check(task_id ~ '^[A-Za-z0-9_-]{1,200}$'),
 state text not null check(state in ('claimed','accepted','submission_unknown','finished_review','failed_review')),
 reported_credits numeric check(reported_credits between 0 and 100000000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((state in ('claimed','submission_unknown') and task_id is null) or (state in ('accepted','finished_review','failed_review') and task_id is not null))
);
alter table public.studio_video_live_releases enable row level security;
alter table public.studio_video_live_attempts enable row level security;
revoke all on public.studio_video_live_releases,public.studio_video_live_attempts from public,anon,authenticated;
grant select,insert,update on public.studio_video_live_releases,public.studio_video_live_attempts to service_role;
create function public.studio_video_live_claim(p_user uuid,p_id uuid,p_quote text,p_request text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;t public.studio_video_live_tariffs%rowtype;w public.credit_balances%rowtype;l public.studio_video_live_releases%rowtype;
begin
 if p_user is null or p_id is null or p_quote is null or p_request is null then raise exception 'video_claim_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found or r.quote_hash<>p_quote or r.state<>'reserved' then raise exception 'video_hold_unverified';end if;
 if exists(select 1 from public.studio_video_live_attempts where reservation_id=p_id) then return false;end if;
 select * into l from public.studio_video_live_releases where reservation_id=p_id and user_id=p_user and quote_hash=p_quote and request_hash=p_request and expires_at>now() for update;
 if not found or l.max_micro_usd<r.estimated_micro_usd then raise exception 'video_release_unverified';end if;
 select * into t from public.studio_video_live_tariffs where version=r.tariff_version and pack_id=r.pack_id and credits=r.credits and enabled for share;
 if not found or t.max_micro_usd<r.estimated_micro_usd then raise exception 'video_tariff_unapproved';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'video_wallet_reconcile_required';end if;
 insert into public.studio_video_live_attempts(reservation_id,user_id,request_hash,state) values(p_id,p_user,p_request,'claimed');
 return true;
end $$;
create function public.studio_video_live_observe(p_user uuid,p_id uuid,p_request text,p_state text,p_task text,p_credits numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare a public.studio_video_live_attempts%rowtype;
begin
 select * into a from public.studio_video_live_attempts where reservation_id=p_id and user_id=p_user and request_hash=p_request for update;
 if not found then raise exception 'video_attempt_unverified';end if;
 if p_state is null or p_state not in ('accepted','submission_unknown','finished_review','failed_review') then raise exception 'video_observation_invalid';end if;
 if a.state=p_state and a.task_id is not distinct from p_task and a.reported_credits is not distinct from p_credits then return a.state;end if;
 if not ((a.state='claimed' and p_state='accepted' and p_task is not null and p_credits is null) or (a.state='claimed' and p_state='submission_unknown' and p_task is null and p_credits is null) or (a.state='accepted' and p_state in ('finished_review','failed_review') and p_task=a.task_id)) then raise exception 'video_observation_conflict';end if;
 update public.studio_video_live_attempts set state=p_state,task_id=p_task,reported_credits=p_credits,updated_at=now() where reservation_id=p_id;
 return p_state;
end $$;
create or replace function public.studio_video_live_cancel(p_user uuid,p_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'video_reservation_not_found';end if;
 if exists(select 1 from public.studio_video_live_attempts a where a.reservation_id=r.id) then return jsonb_build_object('id',r.id,'state','provider_review');end if;
 if r.state<>'reserved' then return jsonb_build_object('id',r.id,'state',r.state,'idempotent',true);end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) then
 update public.studio_video_live_reservations set state='reconcile_required',updated_at=now() where id=p_id;
 return jsonb_build_object('id',p_id,'state','reconcile_required');
 end if;
 update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
 update public.studio_video_live_reservations set state='cancelled',updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','cancelled','released',r.credits);
end $$;

revoke all on function public.studio_video_live_claim(uuid,uuid,text,text),public.studio_video_live_observe(uuid,uuid,text,text,text,numeric),public.studio_video_live_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_video_live_claim(uuid,uuid,text,text),public.studio_video_live_observe(uuid,uuid,text,text,text,numeric),public.studio_video_live_cancel(uuid,uuid) to service_role;

alter table public.studio_video_live_reservations drop constraint studio_video_live_reservations_state_check;
alter table public.studio_video_live_reservations add constraint studio_video_live_reservations_state_check check(state in ('reserved','cancelled','reconcile_required','settled'));
create table public.studio_video_live_artifacts (
 reservation_id uuid primary key references public.studio_video_live_reservations(id),
 user_id uuid not null references auth.users(id),
 task_id text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 byte_length bigint not null check(byte_length between 32 and 52428800),
 object_path text not null unique,
 width int not null,height int not null,video_seconds numeric not null,audio_seconds numeric not null,
 created_at timestamptz not null default now()
);
create table public.studio_video_live_cost_proofs (
 reservation_id uuid primary key references public.studio_video_live_reservations(id),
 task_id text not null unique,
 actual_micro_usd bigint not null check(actual_micro_usd between 1 and 2400000),
 source text not null default 'reviewed_provider_invoice' check(source in ('reviewed_provider_invoice','provider_reported_credits')),
 provider_credits integer check(provider_credits between 64 and 480),
 receipt_sha256 text check(receipt_sha256 ~ '^[a-f0-9]{64}
 evidence_ref text not null unique check(length(btrim(evidence_ref)) between 10 and 160),
 created_at timestamptz not null default now()
);
alter table public.studio_video_live_artifacts enable row level security;
alter table public.studio_video_live_cost_proofs enable row level security;
revoke all on public.studio_video_live_artifacts,public.studio_video_live_cost_proofs from public,anon,authenticated;
grant select,insert on public.studio_video_live_artifacts,public.studio_video_live_cost_proofs to service_role;
create function public.studio_video_live_record(p_user uuid,p_id uuid,p_task text,p_sha text,p_bytes bigint,p_width int,p_height int,p_video numeric,p_audio numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;a public.studio_video_live_artifacts%rowtype;path text;
begin
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' or not exists(select 1 from public.studio_video_live_attempts k where k.reservation_id=p_id and k.user_id=p_user and k.task_id=p_task and k.state='finished_review') then raise exception 'studio_video_artifact_unverified';end if;
 if p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and 52428800 or p_video is null or p_audio is null or abs(p_video-r.duration)>0.5 or abs(p_audio-r.duration)>0.5 or p_width is null or p_height is null or (p_width,p_height) is distinct from (case when r.aspect='16:9' then 1920 else 1080 end,case when r.aspect='9:16' then 1920 else 1080 end) then raise exception 'studio_video_quality_unverified';end if;
 path:=p_user::text||'/'||p_id::text||'/'||p_sha||'.mp4';
 insert into public.studio_video_live_artifacts(reservation_id,user_id,task_id,sha256,byte_length,object_path,width,height,video_seconds,audio_seconds) values(p_id,p_user,p_task,p_sha,p_bytes,path,p_width,p_height,p_video,p_audio) on conflict(reservation_id) do nothing;
 select * into a from public.studio_video_live_artifacts where reservation_id=p_id;
 if (a.user_id,a.task_id,a.sha256,a.byte_length,a.width,a.height,a.video_seconds,a.audio_seconds) is distinct from (p_user,p_task,p_sha,p_bytes,p_width,p_height,p_video,p_audio) then raise exception 'studio_video_artifact_conflict';end if;
 return path;
end $$;
create function public.studio_video_live_settle(p_user uuid,p_id uuid,p_task text,p_sha text,p_actual bigint,p_evidence text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;w public.credit_balances%rowtype;proof public.studio_video_live_cost_proofs%rowtype;n int;rr int;cc int;bb int;tt int;k int;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'studio_video_reservation_unverified';end if;
 if not exists(select 1 from public.studio_video_live_artifacts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.sha256=p_sha) then raise exception 'studio_video_artifact_unverified';end if;
 if r.state='settled' then
 select * into proof from public.studio_video_live_cost_proofs where reservation_id=p_id;
 if not found or (proof.task_id,proof.actual_micro_usd,proof.evidence_ref) is distinct from (p_task,p_actual,p_evidence) then raise exception 'studio_video_settlement_conflict';end if;
 return jsonb_build_object('state','settled','idempotent',true);end if;
 if not exists(select 1 from public.studio_video_live_artifacts a join storage.objects o on o.bucket_id='studio-video-live-private' and o.name=a.object_path join storage.buckets b on b.id=o.bucket_id and b.public=false where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.sha256=p_sha and o.metadata->>'size'=a.byte_length::text and o.metadata->>'mimetype'='video/mp4') then raise exception 'studio_video_private_object_missing';end if;
 if r.state<>'reserved' or p_actual is null or p_actual<=0 or p_evidence is null or not exists(select 1 from public.studio_video_live_attempts a join public.studio_video_live_releases l on l.reservation_id=a.reservation_id and l.request_hash=a.request_hash and l.user_id=a.user_id where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='finished_review' and a.reported_credits=r.duration*16 and p_actual<=l.max_micro_usd and p_actual=r.estimated_micro_usd) then raise exception 'studio_video_cost_review_required';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
 update public.studio_video_live_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'studio_video_wallet_unverified';end if;
 insert into public.studio_video_live_cost_proofs(reservation_id,task_id,actual_micro_usd,evidence_ref,source,provider_credits,receipt_sha256)
 select p_id,p_task,p_actual,p_evidence,'provider_reported_credits',u.credits_amount,u.receipt_sha256 from public.studio_video_live_usage u where u.reservation_id=p_id and u.task_id=p_task and u.actual_usage_micro_usd=p_actual and p_evidence='poyo-status:'||u.receipt_sha256;
 if not found then raise exception 'studio_video_usage_proof_required';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-live:'||p_id::text);
 update public.studio_video_live_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','idempotent',false,'credits',r.credits);
end $$;
revoke all on function public.studio_video_live_record(uuid,uuid,text,text,bigint,int,int,numeric,numeric),public.studio_video_live_settle(uuid,uuid,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_record(uuid,uuid,text,text,bigint,int,int,numeric,numeric),public.studio_video_live_settle(uuid,uuid,text,text,bigint,text) to service_role;
create policy studio_video_live_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'studio-video-live-private') with check(bucket_id<>'studio-video-live-private');
),
 evidence_ref text not null unique check(length(btrim(evidence_ref)) between 10 and 160),
 created_at timestamptz not null default now()
);
alter table public.studio_video_live_artifacts enable row level security;
alter table public.studio_video_live_cost_proofs enable row level security;
revoke all on public.studio_video_live_artifacts,public.studio_video_live_cost_proofs from public,anon,authenticated;
grant select,insert on public.studio_video_live_artifacts,public.studio_video_live_cost_proofs to service_role;
create function public.studio_video_live_record(p_user uuid,p_id uuid,p_task text,p_sha text,p_bytes bigint,p_width int,p_height int,p_video numeric,p_audio numeric)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;a public.studio_video_live_artifacts%rowtype;path text;
begin
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found or r.state<>'reserved' or not exists(select 1 from public.studio_video_live_attempts k where k.reservation_id=p_id and k.user_id=p_user and k.task_id=p_task and k.state='finished_review') then raise exception 'studio_video_artifact_unverified';end if;
 if p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and 52428800 or p_video is null or p_audio is null or abs(p_video-r.duration)>0.5 or abs(p_audio-r.duration)>0.5 or p_width is null or p_height is null or (p_width,p_height) is distinct from (case when r.aspect='16:9' then 1920 else 1080 end,case when r.aspect='9:16' then 1920 else 1080 end) then raise exception 'studio_video_quality_unverified';end if;
 path:=p_user::text||'/'||p_id::text||'/'||p_sha||'.mp4';
 insert into public.studio_video_live_artifacts(reservation_id,user_id,task_id,sha256,byte_length,object_path,width,height,video_seconds,audio_seconds) values(p_id,p_user,p_task,p_sha,p_bytes,path,p_width,p_height,p_video,p_audio) on conflict(reservation_id) do nothing;
 select * into a from public.studio_video_live_artifacts where reservation_id=p_id;
 if (a.user_id,a.task_id,a.sha256,a.byte_length,a.width,a.height,a.video_seconds,a.audio_seconds) is distinct from (p_user,p_task,p_sha,p_bytes,p_width,p_height,p_video,p_audio) then raise exception 'studio_video_artifact_conflict';end if;
 return path;
end $$;
create function public.studio_video_live_settle(p_user uuid,p_id uuid,p_task text,p_sha text,p_actual bigint,p_evidence text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype;w public.credit_balances%rowtype;proof public.studio_video_live_cost_proofs%rowtype;n int;rr int;cc int;bb int;tt int;k int;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'studio_video_reservation_unverified';end if;
 if not exists(select 1 from public.studio_video_live_artifacts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.sha256=p_sha) then raise exception 'studio_video_artifact_unverified';end if;
 if r.state='settled' then
 select * into proof from public.studio_video_live_cost_proofs where reservation_id=p_id;
 if not found or (proof.task_id,proof.actual_micro_usd,proof.evidence_ref) is distinct from (p_task,p_actual,p_evidence) then raise exception 'studio_video_settlement_conflict';end if;
 return jsonb_build_object('state','settled','idempotent',true);end if;
 if r.state<>'reserved' or p_actual is null or p_actual<=0 or p_evidence is null or not exists(select 1 from public.studio_video_live_attempts a join public.studio_video_live_releases l on l.reservation_id=a.reservation_id and l.request_hash=a.request_hash and l.user_id=a.user_id where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='finished_review' and a.reported_credits=r.duration*16 and p_actual<=l.max_micro_usd and p_actual=r.estimated_micro_usd) then raise exception 'studio_video_cost_review_required';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
 update public.studio_video_live_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'studio_video_wallet_unverified';end if;
 insert into public.studio_video_live_cost_proofs values(p_id,p_task,p_actual,p_evidence,now());
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-live:'||p_id::text);
 update public.studio_video_live_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','idempotent',false,'credits',r.credits);
end $$;
revoke all on function public.studio_video_live_record(uuid,uuid,text,text,bigint,int,int,numeric,numeric),public.studio_video_live_settle(uuid,uuid,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_record(uuid,uuid,text,text,bigint,int,int,numeric,numeric),public.studio_video_live_settle(uuid,uuid,text,text,bigint,text) to service_role;
create policy studio_video_live_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'studio-video-live-private') with check(bucket_id<>'studio-video-live-private');

-- Production storage is server-only. Existing buckets and customer objects are untouched.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('studio-video-live-private','studio-video-live-private',false,52428800,array['video/mp4']);
-- Server-observed exact task status, separately auditable from a dollar invoice.
create table public.studio_video_live_usage (
 reservation_id uuid primary key references public.studio_video_live_reservations(id),
 task_id text not null unique,
 provider text not null check(provider='poyo'),
 model text not null check(model='magi-2'),
 credits_amount integer not null check(credits_amount between 64 and 480),
 unit_micro_usd integer not null check(unit_micro_usd=5000),
 actual_usage_micro_usd bigint generated always as (credits_amount::bigint*unit_micro_usd) stored,
 receipt_sha256 text not null check(receipt_sha256 ~ '^[a-f0-9]{64}$'),
 rate_reference text not null check(rate_reference='https://poyo.ai/hub/magi-2-api-pricing'),
 observed_at timestamptz not null default now()
);
alter table public.studio_video_live_usage enable row level security;
revoke all on public.studio_video_live_usage from public,anon,authenticated,service_role;
grant select,insert on public.studio_video_live_usage to service_role;
create function public.studio_video_live_record_usage(p_user uuid,p_id uuid,p_task text,p_credits integer,p_sha text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype; u public.studio_video_live_usage%rowtype;
begin
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found or p_credits is distinct from r.duration*16 or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or not exists(select 1 from public.studio_video_live_attempts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='finished_review' and a.reported_credits=p_credits) then raise exception 'studio_video_usage_unverified';end if;
 select * into u from public.studio_video_live_usage where reservation_id=p_id;
 if found then
 if (u.task_id,u.credits_amount,u.receipt_sha256) is distinct from (p_task,p_credits,p_sha) then raise exception 'studio_video_usage_conflict';end if;
 else
 insert into public.studio_video_live_usage(reservation_id,task_id,provider,model,credits_amount,unit_micro_usd,receipt_sha256,rate_reference) values(p_id,p_task,'poyo','magi-2',p_credits,5000,p_sha,'https://poyo.ai/hub/magi-2-api-pricing') returning * into u;
 end if;
 return jsonb_build_object('state','usage_recorded','providerCredits',u.credits_amount,'usageMicroUSD',u.actual_usage_micro_usd,'invoiceVerified',false);
end $$;
revoke all on function public.studio_video_live_record_usage(uuid,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_record_usage(uuid,uuid,text,integer,text) to service_role;
-- Reviewed failure: only a recorded provider terminal failure with confirmed zero billed credits can release a hold.
create function public.studio_video_live_release_failed(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_live_reservations%rowtype; w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'video_reservation_not_found';end if;
 if not exists(select 1 from public.studio_video_live_attempts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='failed_review' and a.reported_credits=0) or exists(select 1 from public.studio_video_live_artifacts a where a.reservation_id=p_id) then raise exception 'video_failure_cost_unverified';end if;
 if r.state='cancelled' then return jsonb_build_object('state','cancelled','idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'video_failure_state_unverified';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) then
 update public.studio_video_live_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
 update public.studio_video_live_reservations set state='cancelled',updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-live:'||p_id::text);
 return jsonb_build_object('state','cancelled','released',r.credits);
end $$;
revoke all on function public.studio_video_live_release_failed(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_release_failed(uuid,uuid,text) to service_role;

-- Approval and hold in one transaction; the caller derives quote and request hashes on the server.
create function public.studio_video_live_enqueue(p_user uuid,p_id uuid,p_quote text,p_tariff text,p_pack text,p_duration int,p_aspect text,p_prompt text,p_request text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; l public.studio_video_live_releases%rowtype; t public.studio_video_live_tariffs%rowtype;
begin
 if p_request is null or p_request !~ '^[a-f0-9]{64}$' then raise exception 'video_request_hash_invalid';end if;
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
revoke all on function public.studio_video_live_enqueue(uuid,uuid,text,text,text,int,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_enqueue(uuid,uuid,text,text,text,int,text,text,text) to service_role;
