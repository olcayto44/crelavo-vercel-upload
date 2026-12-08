-- Reuse existing credit ledger/reservation, release, attempt, receipt and delivery proof.
-- Keep production tariff release gate intact. No automatic tariff or account activation.
begin;
create table if not exists public.studio_special_edit_terms (
 tariff_id uuid primary key references public.studio_video_edit_tariffs(id) on delete restrict,
 billing_basis text not null check(billing_basis in ('rounded_seconds','bounded_job')),
 cost_per_unit_micro_usd integer not null check(cost_per_unit_micro_usd between 1 and 700000),
 credits_per_unit integer not null check(credits_per_unit between 1 and 100000),
 max_duration_ms integer not null check(max_duration_ms between 500 and 5000),
 max_pixels integer not null check(max_pixels between 1 and 8294400),
 max_edge integer not null check(max_edge between 1 and 3840),
 account_rate_evidence text not null check(account_rate_evidence ~ '^[a-f0-9]{64}$'),
 commercial_evidence text not null check(commercial_evidence ~ '^[a-f0-9]{64}$'),
 provider_acceptance_evidence text not null check(provider_acceptance_evidence ~ '^[a-f0-9]{64}$'),
 net_credit_floor_micro_usd integer not null check(net_credit_floor_micro_usd>0),
 overhead_per_job_micro_usd integer not null check(overhead_per_job_micro_usd>=0),
 margin_bps integer not null check(margin_bps between 0 and 9999),
 approved boolean not null default false
);
create table if not exists public.studio_special_edit_orders (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 operation text not null check(operation in ('enhance','background','object','subtitles')),
 model text not null,
 object_prompt text,
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 source_duration_ms integer not null check(source_duration_ms between 1 and 5000),
 terms_snapshot jsonb not null,
 tariff_snapshot jsonb not null,
 check((operation='object' and object_prompt is not null and length(trim(object_prompt)) between 1 and 500) or (operation<>'object' and object_prompt is null))
);
alter table public.studio_special_edit_orders add column if not exists terms_snapshot jsonb;
alter table public.studio_special_edit_orders add column if not exists tariff_snapshot jsonb;
alter table public.studio_special_edit_orders alter column terms_snapshot set not null;
alter table public.studio_special_edit_orders alter column tariff_snapshot set not null;
-- Charged but unusable output must not be presented as delivered or charged to customer.
create table if not exists public.studio_special_edit_rejections (
 reservation_id uuid primary key references public.studio_video_edit_reservations(id) on delete restrict,
 task_id text not null,
 result_sha256 text not null check(result_sha256 ~ '^[a-f0-9]{64}$'),
 reason text not null check(reason in ('duration_changed','resolution_changed','audio_lost','alpha_invalid','caption_invalid','semantic_rejected')),
 reviewed_at timestamptz not null default now()
);
alter table public.studio_special_edit_terms enable row level security;
alter table public.studio_special_edit_orders enable row level security;
alter table public.studio_special_edit_rejections enable row level security;
revoke all on public.studio_special_edit_terms,public.studio_special_edit_orders,public.studio_special_edit_rejections from public,anon,authenticated,service_role;
grant select on public.studio_special_edit_terms,public.studio_special_edit_orders,public.studio_special_edit_rejections to service_role;
-- Terms/rejection writes are not exposed to client or general service role.
create or replace function public.studio_special_customer_enqueue(p_user uuid,p_id uuid,p_project uuid,p_asset uuid,p_sha text,p_quote text,p_tariff uuid,p_version text,p_operation text,p_prompt text,p_credits integer,p_cost bigint,p_request text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; o public.studio_special_edit_orders%rowtype; t public.studio_video_edit_tariffs%rowtype; s public.studio_special_edit_terms%rowtype; f public.studio_video_edit_proofs%rowtype; w public.credit_balances%rowtype; units integer; secs integer; used bigint; model text;
begin
 if p_user is null or p_id is null or p_project is null or p_asset is null or p_tariff is null or p_operation not in ('enhance','background','object','subtitles') or p_operation is null or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' or coalesce(p_quote,'') !~ '^[a-f0-9]{64}$' or coalesce(p_request,'') !~ '^[a-f0-9]{64}$' or p_credits is null or p_credits<=0 or p_cost is null or p_cost<=0 or p_cost>700000 or (p_operation='object' and (p_prompt is null or length(trim(p_prompt)) not between 1 and 500 or p_prompt<>trim(p_prompt))) or (p_operation<>'object' and p_prompt is not null) then raise exception 'special_invalid_request';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'special_owner_required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id for update;
 if found then
  select * into o from public.studio_special_edit_orders where reservation_id=p_id;
  if not found or (r.user_id,r.project_id,r.asset_id,r.source_sha256,r.quote_hash,r.tariff_id,r.tariff_version,r.operation,r.credits,r.estimated_micro_usd,o.object_prompt,o.request_hash) is distinct from (p_user,p_project,p_asset,p_sha,p_quote,p_tariff,p_version,p_operation,p_credits,p_cost,p_prompt,p_request) then raise exception 'special_reservation_conflict';end if;
  return jsonb_build_object('id',p_id,'state',r.state,'credits',r.credits,'idempotent',true);
 end if;
 model:=case p_operation when 'enhance' then 'topaz/upscale/video/precision' when 'background' then 'bria/video/background-removal/v3' when 'object' then 'bria/video/erase/prompt' else 'fal-ai/elevenlabs/speech-to-text/scribe-v2' end;
 select * into t from public.studio_video_edit_tariffs where id=p_tariff and version=p_version and operation=p_operation and enabled for share;
 if not found or t.model<>model then raise exception 'special_tariff_closed';end if;
 select * into s from public.studio_special_edit_terms where tariff_id=t.id and approved for share;
 if not found or (s.billing_basis='rounded_seconds') is distinct from (p_operation in ('background','object')) then raise exception 'special_terms_closed';end if;
 select * into f from public.studio_video_edit_proofs where asset_id=p_asset and user_id=p_user and project_id=p_project and sha256=p_sha and proof_version=1 and mime='video/mp4' and verified_at between now()-interval '24 hours' and now() for share;
 if not found or f.duration_ms>least(s.max_duration_ms,t.max_seconds*1000) or f.bytes>50000000 or f.width::bigint*f.height>s.max_pixels or greatest(f.width,f.height)>s.max_edge or (p_operation='object' and f.duration_ms not between 500 and 4999) then raise exception 'special_source_review';end if;
 if not exists(select 1 from public.studio_assets a join public.studio_projects p on p.id=a.project_id and p.user_id=a.user_id join public.studio_upscale_source_jobs j on j.asset_id=a.id and j.user_id=a.user_id and j.project_id=a.project_id join storage.objects x on x.bucket_id=a.bucket_id and x.name=a.object_path join storage.buckets b on b.id=x.bucket_id and not b.public where a.id=p_asset and a.user_id=p_user and a.project_id=p_project and p.status<>'archived' and p.category in ('video_tools','video_clipping') and a.bucket_id='studio-private' and a.kind='video' and a.content_type='video/mp4' and a.byte_size=f.bytes and x.metadata->>'size'=a.byte_size::text and x.metadata->>'mimetype'='video/mp4' and j.state='verified' and j.object_path=a.object_path and j.bytes=a.byte_size and split_part(a.object_path,'/',1)=p_user::text and split_part(a.object_path,'/',2)=p_project::text) then raise exception 'special_source_changed';end if;
 secs:=ceil(f.duration_ms::numeric/1000)::integer;units:=case s.billing_basis when 'rounded_seconds' then secs else 1 end;
 if p_cost<>units::bigint*s.cost_per_unit_micro_usd or p_credits<>units::bigint*s.credits_per_unit or p_credits::numeric*s.net_credit_floor_micro_usd*(10000-s.margin_bps)<(p_cost::numeric+s.overhead_per_job_micro_usd)*10000 then raise exception 'special_quote_or_margin_changed';end if;
 if exists(select 1 from public.studio_video_edit_reservations where (user_id=p_user or operation in ('enhance','background','object','subtitles')) and state in ('reserved','reconcile_required')) then raise exception 'special_queue_busy';end if;
 select coalesce(sum(greatest(x.estimated_micro_usd,coalesce(c.actual_micro_usd,0))),0) into used from public.studio_video_edit_attempts a join public.studio_video_edit_reservations x on x.id=a.reservation_id left join public.studio_video_edit_cost_receipts c on c.reservation_id=x.id where x.operation in ('enhance','background','object','subtitles') and a.created_at>=now()-interval '24 hours';
 if used+p_cost>1400000 then raise exception 'special_daily_limit';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<w.reserved or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits then raise exception 'special_wallet_review';end if;
 if (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'special_wallet_expired';end if;
 if w.balance-w.reserved<p_credits then return jsonb_build_object('state','insufficient','required',p_credits,'available',w.balance-w.reserved,'shortfall',p_credits-w.balance+w.reserved);end if;
 insert into public.studio_video_edit_reservations(id,user_id,project_id,asset_id,source_sha256,quote_hash,tariff_id,tariff_version,operation,target,billable_seconds,credits,estimated_micro_usd,credit_period) values(p_id,p_user,p_project,p_asset,p_sha,p_quote,p_tariff,p_version,p_operation,t.target,secs,p_credits,p_cost,jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at));
 insert into public.studio_special_edit_orders(reservation_id,operation,model,object_prompt,request_hash,source_duration_ms,terms_snapshot,tariff_snapshot) values(p_id,p_operation,model,p_prompt,p_request,f.duration_ms,to_jsonb(s),to_jsonb(t));
 insert into public.studio_video_edit_releases(reservation_id,request_hash,max_micro_usd,expires_at,evidence) values(p_id,p_request,p_cost,now()+interval '15 minutes','customer-confirmed-special-v1:'||p_quote);
 update public.credit_balances set reserved=reserved+p_credits,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',p_credits,'studio-video-edit-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','reserved','credits',p_credits,'idempotent',false);
end $$;
create or replace function public.studio_special_customer_claim(p_user uuid,p_id uuid,p_hash text,p_source_sha text)
returns boolean language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype;used bigint;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') or r.state<>'reserved' or r.source_sha256 is distinct from p_source_sha or r.billable_seconds>5 or r.estimated_micro_usd>700000 then return false;end if;
 if not exists(select 1 from public.studio_special_edit_orders o join public.studio_video_edit_releases l on l.reservation_id=o.reservation_id join public.studio_video_edit_tariffs t on t.id=r.tariff_id join public.studio_special_edit_terms s on s.tariff_id=t.id where o.reservation_id=r.id and o.operation=r.operation and o.model=t.model and o.request_hash=p_hash and l.request_hash=p_hash and l.max_micro_usd=r.estimated_micro_usd and l.expires_at>now() and t.version=r.tariff_version and t.enabled and s.approved and o.terms_snapshot=to_jsonb(s) and o.tariff_snapshot=to_jsonb(t)) then return false;end if;
 if exists(select 1 from public.studio_video_edit_attempts a join public.studio_video_edit_reservations x on x.id=a.reservation_id where x.operation in ('enhance','background','object','subtitles') and x.state in ('reserved','reconcile_required')) then return false;end if;
 select coalesce(sum(greatest(x.estimated_micro_usd,coalesce(c.actual_micro_usd,0))),0) into used from public.studio_video_edit_attempts a join public.studio_video_edit_reservations x on x.id=a.reservation_id left join public.studio_video_edit_cost_receipts c on c.reservation_id=x.id where x.operation in ('enhance','background','object','subtitles') and a.created_at>=now()-interval '24 hours';
 if used+r.estimated_micro_usd>1400000 then return false;end if;
 insert into public.studio_video_edit_attempts(reservation_id,request_hash,state) values(r.id,p_hash,'claimed') on conflict(reservation_id) do nothing;
 return found;
end $$;
CREATE OR REPLACE FUNCTION public.studio_special_customer_observe(p_user uuid, p_id uuid, p_hash text, p_state text, p_task text)
 RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.studio_video_edit_attempts%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 if not exists(select 1 from public.studio_video_edit_reservations r where r.id=p_id and r.user_id=p_user and r.operation in ('enhance','background','object','subtitles') and r.state='reserved') then return false;end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id and request_hash=p_hash for update;
 if not found then return false;end if;
 if a.provider_task_id is not null and a.provider_task_id is distinct from p_task then return false;end if;
 if p_state=a.state and p_task is not distinct from a.provider_task_id then return true;end if;
 if not ((a.state='claimed' and p_state='submission_unknown' and p_task is null) or (a.state in ('claimed','submission_unknown') and p_state='submitted' and p_task is not null) or (a.state in ('submitted','processing') and p_state in ('processing','completed_review','failed_review') and p_task is not null)) then return false;end if;
 update public.studio_video_edit_attempts set state=p_state,provider_task_id=p_task,updated_at=now() where reservation_id=p_id;
 return true;
end $function$
;
CREATE OR REPLACE FUNCTION public.studio_special_customer_cancel(p_user uuid, p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.studio_video_edit_reservations%rowtype; w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'edit_reservation_not_found';end if;
 if r.state<>'reserved' then return jsonb_build_object('id',r.id,'state',r.state,'idempotent',true);end if;
 if exists(select 1 from public.studio_video_edit_attempts where reservation_id=p_id) then return jsonb_build_object('id',r.id,'state','provider_review');end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) then
 update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
 update public.studio_video_edit_reservations set state='cancelled',updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','cancelled','released',r.credits);
end $function$
;
create or replace function public.studio_special_customer_record(p_user uuid,p_id uuid,p_task text,p_cost bigint,p_evidence text,p_artifact jsonb,p_rejection jsonb)
returns boolean language plpgsql security definer set search_path='' as $
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; p public.studio_video_edit_proofs%rowtype; x public.studio_video_edit_artifacts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; j public.studio_special_edit_rejections%rowtype; expected_path text; expected_mime text; outcome text; b bigint; width integer; height integer; duration integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user and state='reserved' and operation in ('enhance','background','object','subtitles') for update;
 if not found or p_cost is null or p_cost<0 or p_cost>r.estimated_micro_usd or coalesce(p_evidence,'') !~ '^fal-billing-event:[a-f0-9]{64}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' and exists(select 1 from public.studio_special_edit_rejections j join public.studio_video_edit_artifacts f on f.reservation_id=j.reservation_id and f.sha256=j.result_sha256 where j.reservation_id=p_id and j.task_id=p_task and j.reason='semantic_rejected') and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id) then
  update public.studio_video_edit_cost_receipts set outcome='confirmed_failure' where reservation_id=p_id; c.outcome:='confirmed_failure';
 end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 then return false;end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=r.id and provider_task_id=p_task for update;
 if not found or a.state not in ('completed_review','failed_review') or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=r.id and l.request_hash=a.request_hash and l.max_micro_usd>=p_cost) then return false;end if;
 if p_artifact is not null then
  if a.state<>'completed_review' or p_cost<=0 or p_rejection is not null or coalesce(p_artifact->>'sha256','') !~ '^[a-f0-9]{64}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 or coalesce(p_artifact->>'bytes','') !~ '^[0-9]{1,8}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 or coalesce(p_artifact->>'width','') !~ '^[0-9]{1,4}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 or coalesce(p_artifact->>'height','') !~ '^[0-9]{1,4}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 or coalesce(p_artifact->>'duration_ms','') !~ '^[0-9]{1,5}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 then return false;end if;
  b:=(p_artifact->>'bytes')::bigint;width:=(p_artifact->>'width')::integer;height:=(p_artifact->>'height')::integer;duration:=(p_artifact->>'duration_ms')::integer;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or width<>p.width or height<>p.height or duration<1 or abs(duration-p.duration_ms)>500 or b<1 or b>50000000 or (r.operation='subtitles' and b>250000) or (r.operation<>'subtitles' and b<32) or p_artifact->>'object_path' is distinct from expected_path or p_artifact->>'mime' is distinct from expected_mime then return false;end if;
  if not exists(select 1 from storage.objects o join storage.buckets s on s.id=o.bucket_id and not s.public where o.bucket_id='studio-video-edit-special-results' and o.name=expected_path and o.metadata->>'size'=b::text and o.metadata->>'mimetype'=expected_mime) then return false;end if;
  insert into public.studio_video_edit_artifacts(reservation_id,task_id,object_path,sha256,bytes,width,height,duration_ms,mime,proof_version) values(r.id,p_task,expected_path,p_artifact->>'sha256',b,width,height,duration,expected_mime,1) on conflict(reservation_id) do nothing;
  select * into x from public.studio_video_edit_artifacts where reservation_id=r.id;
  if (x.task_id,x.object_path,x.sha256,x.bytes,x.width,x.height,x.duration_ms,x.mime,x.proof_version) is distinct from (p_task,expected_path,p_artifact->>'sha256',b,width,height,duration,expected_mime,1) then raise exception 'special_artifact_conflict';end if;
  outcome:='delivered';
 elsif p_rejection is not null then
  if a.state<>'completed_review' or p_cost<=0 or coalesce(p_rejection->>'sha256','') !~ '^[a-f0-9]{64}(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
 or p_rejection->>'reason' not in ('duration_changed','resolution_changed','audio_lost','alpha_invalid','caption_invalid') or exists(select 1 from public.studio_video_edit_artifacts where reservation_id=r.id) or exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=r.id) then return false;end if;
  insert into public.studio_special_edit_rejections(reservation_id,task_id,result_sha256,reason) values(r.id,p_task,p_rejection->>'sha256',p_rejection->>'reason') on conflict(reservation_id) do nothing;
  select * into j from public.studio_special_edit_rejections where reservation_id=r.id;
  if (j.task_id,j.result_sha256,j.reason) is distinct from (p_task,p_rejection->>'sha256',p_rejection->>'reason') then raise exception 'special_rejection_conflict';end if;
  outcome:='confirmed_failure';
 else
  if a.state<>'failed_review' or p_cost<>0 or exists(select 1 from public.studio_video_edit_artifacts where reservation_id=r.id) then return false;end if;
  outcome:='confirmed_failure';
 end if;
 insert into public.studio_video_edit_cost_receipts(reservation_id,task_id,actual_micro_usd,evidence,outcome) values(r.id,p_task,p_cost,p_evidence,outcome) on conflict(reservation_id) do nothing;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=r.id;
 if (c.task_id,c.actual_micro_usd,c.evidence,c.outcome) is distinct from (p_task,p_cost,p_evidence,outcome) then raise exception 'special_receipt_conflict';end if;
 return true;
end $;
create or replace function public.studio_special_customer_finish(p_user uuid,p_id uuid,p_task text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; v public.studio_video_edit_delivery_reviews%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; expected_path text; expected_mime text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation not in ('enhance','background','object','subtitles') then raise exception 'special_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'special_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'special_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found or c.evidence !~ '^fal-billing-event:[a-f0-9]{64}$' or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'special_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 then raise exception 'special_completion_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'special_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||case r.operation when 'background' then '.webm' when 'subtitles' then '.srt' else '.mp4' end;
  expected_mime:=case r.operation when 'background' then 'video/webm' when 'subtitles' then 'application/x-subrip' else 'video/mp4' end;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or f.object_path<>expected_path or f.mime<>expected_mime or f.width<>p.width or f.height<>p.height or abs(f.duration_ms-p.duration_ms)>500 or (r.operation='subtitles' and f.bytes>250000) then raise exception 'special_output_review';end if;
  select * into v from public.studio_video_edit_delivery_reviews where reservation_id=p_id and task_id=p_task and operation=r.operation and source_sha256=r.source_sha256 and result_sha256=f.sha256 for share;
  if not found or not v.technical_verified or not v.audio_preserved or not v.semantic_verified or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
  if not exists(select 1 from storage.objects x join storage.buckets b on b.id=x.bucket_id and not b.public where x.bucket_id='studio-video-edit-special-results' and x.name=f.object_path and x.metadata->>'size'=f.bytes::text and x.metadata->>'mimetype'=f.mime) then raise exception 'special_private_output_required';end if;
 elsif c.outcome='confirmed_failure' then
  if not ((a.state='failed_review' and c.actual_micro_usd=0 and not exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id)) or (a.state in ('failed_review','completed_review') and exists(select 1 from public.studio_special_edit_rejections j where j.reservation_id=p_id and j.task_id=p_task) and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id))) then raise exception 'special_failure_review_required';end if;
 else raise exception 'special_outcome_invalid';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 if c.outcome='confirmed_failure' then
  update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
  update public.studio_video_edit_reservations set state='refunded',updated_at=now() where id=p_id;
  return jsonb_build_object('state','refunded','released',r.credits,'idempotent',false);
 end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'edit_wallet_unverified';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-edit-live:'||p_id::text);
 update public.studio_video_edit_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','credits',r.credits,'idempotent',false);

end; $$;
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text),public.studio_special_customer_claim(uuid,uuid,text,text),public.studio_special_customer_observe(uuid,uuid,text,text,text),public.studio_special_customer_cancel(uuid,uuid),public.studio_special_customer_finish(uuid,uuid,text),public.studio_special_customer_record(uuid,uuid,text,bigint,text,jsonb,jsonb) to service_role;
-- Do not enable existing production tariff gate, add paid worker flags, or change Whop.
commit;
