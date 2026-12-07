-- Closed commercial foundation. No tariff activation, no wallet changes, no new table write grants.
-- Only the Upscale contract has verified real provider cost and delivery evidence.
-- Before granting worker write access, prove live reserve/claim/poll/settle/refund, price and daily budget.
begin;
CREATE OR REPLACE FUNCTION public.studio_video_edit_live_cancel(p_user uuid, p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.studio_video_edit_reservations%rowtype; w public.credit_balances%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation<>'upscale' then raise exception 'edit_reservation_not_found';end if;
 if r.state<>'reserved' then return jsonb_build_object('id',r.id,'state',r.state,'idempotent',true);end if;
 if exists(select 1 from public.studio_video_edit_attempts where reservation_id=p_id) then return jsonb_build_object('id',r.id,'state','provider_review');end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) then
 update public.studio_video_edit_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 update public.credit_balances set reserved=reserved-r.credits,updated_at=now() where user_id=p_user;
 update public.studio_video_edit_reservations set state='cancelled',updated_at=now() where id=p_id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',r.credits,'studio-video-edit-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','cancelled','released',r.credits);
end $function$;
revoke all on function public.studio_video_edit_live_cancel(uuid,uuid) from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.studio_video_edit_live_claim(p_user uuid, p_id uuid, p_hash text, p_source_sha text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.studio_video_edit_reservations%rowtype; budget_used bigint;
begin
 -- Serialize all Upscale claims, not just claims from one account.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation<>'upscale' or r.state<>'reserved' or r.source_sha256 is distinct from p_source_sha then return false;end if;
 if not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=r.id and l.request_hash=p_hash and l.max_micro_usd>=r.estimated_micro_usd and l.max_micro_usd<=144000 and l.expires_at>now()) then return false;end if;
 if not exists(select 1 from public.studio_video_edit_tariffs t where t.id=r.tariff_id and t.version=r.tariff_version and t.enabled) then return false;end if;
 if r.billable_seconds>5 or r.estimated_micro_usd>144000 then return false;end if;
 if exists(select 1 from public.studio_video_edit_attempts a join public.studio_video_edit_reservations x on x.id=a.reservation_id where x.operation='upscale' and x.state in ('reserved','reconcile_required')) then return false;end if;
 select coalesce(sum(greatest(x.estimated_micro_usd,coalesce(c.actual_micro_usd,0))),0) into budget_used from public.studio_video_edit_attempts a join public.studio_video_edit_reservations x on x.id=a.reservation_id left join public.studio_video_edit_cost_receipts c on c.reservation_id=x.id where x.operation='upscale' and a.created_at>=now()-interval '24 hours';
 if budget_used+r.estimated_micro_usd>288000 then return false;end if;
 insert into public.studio_video_edit_attempts(reservation_id,request_hash,state) values(r.id,p_hash,'claimed') on conflict(reservation_id) do nothing;
 return found;
end $function$;
revoke all on function public.studio_video_edit_live_claim(uuid,uuid,text,text) from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.studio_video_edit_live_finish(p_user uuid, p_id uuid, p_task text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.studio_video_edit_reservations%rowtype; a public.studio_video_edit_attempts%rowtype; c public.studio_video_edit_cost_receipts%rowtype; f public.studio_video_edit_artifacts%rowtype; w public.credit_balances%rowtype; p public.studio_video_edit_proofs%rowtype; n integer; rr integer; cc integer; bb integer; tt integer; k integer; short_edge integer; expected_path text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and user_id=p_user for update;
 if not found or r.operation<>'upscale' then raise exception 'edit_reservation_not_found';end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id for update;
 if not found or a.provider_task_id is distinct from p_task or p_task is null then raise exception 'edit_task_unverified';end if;
 if r.state in ('settled','refunded') then return jsonb_build_object('state',r.state,'idempotent',true);end if;
 if r.state<>'reserved' then raise exception 'edit_reconcile_required';end if;
 select * into c from public.studio_video_edit_cost_receipts where reservation_id=p_id and task_id=p_task for share;
 if not found then raise exception 'edit_cost_receipt_required';end if;
 if c.outcome='delivered' then
  if a.state<>'completed_review' or c.actual_micro_usd<=0 or c.actual_micro_usd>r.estimated_micro_usd or not exists(select 1 from public.studio_video_edit_releases l where l.reservation_id=p_id and l.request_hash=a.request_hash and c.actual_micro_usd<=l.max_micro_usd) then raise exception 'edit_cost_review_required';end if;
  select * into f from public.studio_video_edit_artifacts where reservation_id=p_id and task_id=p_task for share;
  if not found then raise exception 'edit_artifact_required';end if;
  expected_path:=p_user::text||'/'||r.project_id::text||'/'||r.id::text||'.mp4';
  if f.object_path<>expected_path then raise exception 'edit_artifact_path_invalid';end if;
  select * into p from public.studio_video_edit_proofs where asset_id=r.asset_id and user_id=p_user and project_id=r.project_id and sha256=r.source_sha256 for share;
  if not found or abs(f.duration_ms-p.duration_ms)>500 then raise exception 'edit_output_duration_review';end if;
  short_edge:=case r.target when '1080p' then 1080 when '2k' then 1440 when '4k' then 2160 else 0 end;
  if r.operation in ('enhance','upscale') and (f.mime<>'video/mp4' or short_edge=0 or abs(least(f.width,f.height)-short_edge)>2 or abs(f.width::numeric/f.height-p.width::numeric/p.height)>.05) then raise exception 'edit_output_geometry_review';end if;
  if r.operation='background' then raise exception 'edit_alpha_verification_pending';end if;
 elsif c.outcome='confirmed_failure' then
  if a.state<>'failed_review' or c.actual_micro_usd<>0 or exists(select 1 from public.studio_video_edit_artifacts where reservation_id=p_id) then raise exception 'edit_failure_review_required';end if;
 else raise exception 'edit_outcome_invalid';end if;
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
end; $function$;
revoke all on function public.studio_video_edit_live_finish(uuid,uuid,text) from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.studio_video_edit_live_observe(p_user uuid, p_id uuid, p_hash text, p_state text, p_task text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a public.studio_video_edit_attempts%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 if not exists(select 1 from public.studio_video_edit_reservations r where r.id=p_id and r.user_id=p_user and r.operation='upscale' and r.state='reserved') then return false;end if;
 select * into a from public.studio_video_edit_attempts where reservation_id=p_id and request_hash=p_hash for update;
 if not found then return false;end if;
 if a.provider_task_id is not null and a.provider_task_id is distinct from p_task then return false;end if;
 if p_state=a.state and p_task is not distinct from a.provider_task_id then return true;end if;
 if not ((a.state='claimed' and p_state='submission_unknown' and p_task is null) or (a.state in ('claimed','submission_unknown') and p_state='submitted' and p_task is not null) or (a.state in ('submitted','processing') and p_state in ('processing','completed_review','failed_review') and p_task is not null)) then return false;end if;
 update public.studio_video_edit_attempts set state=p_state,provider_task_id=p_task,updated_at=now() where reservation_id=p_id;
 return true;
end $function$;
revoke all on function public.studio_video_edit_live_observe(uuid,uuid,text,text,text) from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.studio_video_edit_live_reserve(p_user uuid, p_id uuid, p_project uuid, p_asset uuid, p_sha text, p_hash text, p_tariff uuid, p_version text, p_operation text, p_target text, p_credits integer, p_cost bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.studio_video_edit_reservations%rowtype; t public.studio_video_edit_tariffs%rowtype; p public.studio_video_edit_proofs%rowtype; w public.credit_balances%rowtype; secs integer; credits_due bigint; cost_due bigint;
begin
 -- Admission remains disabled until a separately reviewed release migration.
 if not exists(select 1 from public.studio_video_edit_tariffs where operation='upscale' and enabled) then raise exception 'edit_commercial_release_disabled';end if;
 if p_user is null or p_id is null or p_project is null or p_asset is null or p_tariff is null or p_version is null or p_operation is null or p_operation <> 'upscale' or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_credits is null or p_credits<=0 or p_cost is null or p_cost<=0 then raise exception 'edit_invalid_request'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id for update;
 if found then
 if (r.user_id,r.project_id,r.asset_id,r.source_sha256,r.quote_hash,r.tariff_id,r.tariff_version,r.operation,r.target,r.credits,r.estimated_micro_usd) is distinct from (p_user,p_project,p_asset,p_sha,p_hash,p_tariff,p_version,p_operation,p_target,p_credits,p_cost) then raise exception 'edit_reservation_conflict';end if;
 return jsonb_build_object('id',r.id,'state',r.state,'credits',r.credits,'idempotent',true);
 end if;
 select * into t from public.studio_video_edit_tariffs where id=p_tariff and version=p_version and operation=p_operation and target is not distinct from p_target and enabled for share;
 if not found or (p_operation in ('enhance','upscale') and t.model<>'fal-ai/bytedance-upscaler/upscale/video') or (p_operation='background' and t.model<>'bria/video/background-removal') then raise exception 'edit_tariff_unapproved';end if;
 select * into p from public.studio_video_edit_proofs where asset_id=p_asset and project_id=p_project and user_id=p_user and sha256=p_sha and proof_version=1 for share;
 if not found or p.duration_ms>least(t.max_seconds,5)*1000 or p.bytes>50000000 or greatest(p.width,p.height)>3840 or p.width::bigint*p.height>8294400 then raise exception 'edit_source_unverified';end if;
 if not exists(select 1 from public.studio_assets a join public.studio_projects j on j.id=a.project_id and j.user_id=a.user_id where a.id=p_asset and a.project_id=p_project and a.user_id=p_user and j.category in ('video_tools','video_clipping') and a.kind='video' and a.bucket_id='studio-private' and a.content_type='video/mp4' and a.byte_size=p.bytes and split_part(a.object_path,'/',1)=p_user::text and split_part(a.object_path,'/',2)=p_project::text) then raise exception 'edit_source_changed';end if;
 secs:=greatest(t.min_billable_seconds,ceil(p.duration_ms::numeric/1000)::integer);credits_due:=secs::bigint*t.credits_per_second;cost_due:=secs::bigint*t.micro_usd_per_second;
 if credits_due<>p_credits or cost_due<>p_cost then raise exception 'edit_quote_changed';end if;
 if exists(select 1 from public.studio_video_edit_reservations where user_id=p_user and state in ('reserved','reconcile_required')) then raise exception 'edit_existing_hold';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or least(w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<w.reserved or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits then raise exception 'edit_wallet_unverified';end if;
 if (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits::bigint+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then raise exception 'edit_wallet_period_expired';end if;
 if w.balance-w.reserved<p_credits then return jsonb_build_object('state','insufficient','required',p_credits,'available',w.balance-w.reserved,'shortfall',p_credits-w.balance+w.reserved);end if;
 insert into public.studio_video_edit_reservations(id,user_id,project_id,asset_id,source_sha256,quote_hash,tariff_id,tariff_version,operation,target,billable_seconds,credits,estimated_micro_usd,credit_period) values(p_id,p_user,p_project,p_asset,p_sha,p_hash,p_tariff,p_version,p_operation,p_target,secs,p_credits,p_cost,jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at));
 update public.credit_balances set reserved=reserved+p_credits,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',p_credits,'studio-video-edit-live:'||p_id::text);
 return jsonb_build_object('id',p_id,'state','reserved','credits',p_credits,'idempotent',false);
end $function$;
revoke all on function public.studio_video_edit_live_reserve(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint) from public, anon, authenticated, service_role;
-- No executable permissions for API roles until the separate worker release review.
commit;
