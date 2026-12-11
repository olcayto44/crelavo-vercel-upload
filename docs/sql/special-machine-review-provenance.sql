-- Distinguish an exact enhancement machine-fidelity policy from semantic approval.
-- Existing semantic reviews retain their original meaning; no approval is opened.
begin;
alter table public.studio_special_edit_quality_decisions add column if not exists review_method text not null default 'semantic_review' check(review_method in ('semantic_review','machine_fidelity_v2'));
alter table public.studio_video_edit_delivery_reviews add column if not exists review_method text not null default 'semantic_review' check(review_method in ('semantic_review','machine_fidelity_v2'));
alter table public.studio_video_edit_delivery_reviews drop constraint studio_video_edit_delivery_reviews_semantic_verified_check;
alter table public.studio_video_edit_delivery_reviews add constraint studio_video_edit_delivery_reviews_semantic_verified_check check((review_method='semantic_review' and semantic_verified) or (review_method='machine_fidelity_v2' and operation='enhance' and not semantic_verified));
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
 if c.outcome='delivered' and exists(select 1 from public.studio_special_edit_rejections j join public.studio_video_edit_artifacts artifact_row on artifact_row.reservation_id=j.reservation_id and artifact_row.sha256=j.result_sha256 where j.reservation_id=p_id and j.task_id=p_task and j.reason='semantic_rejected') and not exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id) then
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
  if not found or not v.technical_verified or not v.audio_preserved or not ((v.review_method='semantic_review' and v.semantic_verified) or (v.review_method='machine_fidelity_v2' and r.operation='enhance' and not v.semantic_verified and exists(select 1 from public.studio_special_edit_quality_decisions d where d.reservation_id=r.id and d.task_id=p_task and d.result_sha256=f.sha256 and d.accepted and d.review_method='machine_fidelity_v2'))) or (r.operation='background' and (v.alpha_samples<3 or v.alpha_mixed*100<v.alpha_samples*67)) or (r.operation='subtitles' and v.caption_count<1) then raise exception 'special_review_required';end if;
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

create or replace function public.studio_enhance_machine_review_v2(p_id uuid,p_task text,p_sha text)
returns jsonb language plpgsql security definer set search_path='' as $machine$
declare cfg jsonb; e jsonb; r public.studio_video_edit_reservations%rowtype; reviewer text; candidate public.studio_special_edit_candidate_proofs%rowtype; d public.studio_special_edit_quality_decisions%rowtype;
begin
 if p_id is null or p_task is null or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' then raise exception 'machine_scope';end if;
 select value into cfg from public.platform_configs where key='enhance_full_frame_auto_approval_v2';
 if cfg->>'enabled' is distinct from 'true' or cfg->>'policy' is distinct from 'enhance-full-frame-fidelity-v2' or cfg->>'providerAcceptanceVerified' is distinct from 'true' then raise exception 'machine_policy_closed';end if;
 select * into r from public.studio_video_edit_reservations where id=p_id and operation='enhance';
 if not found then raise exception 'machine_enhance_only';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||r.user_id::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and operation='enhance' for update;
 select value into e from public.platform_configs where key='special_full_frame_quality_v2:'||p_id::text;
 if e->>'policy' is distinct from 'enhance-full-frame-fidelity-v2' or e->>'decision' is distinct from 'eligible' or e->>'reservationId' is distinct from p_id::text or e->>'taskId' is distinct from p_task or e->>'sourceSha' is distinct from r.source_sha256 or e->>'resultSha' is distinct from p_sha or e->>'geometryPassed' is distinct from 'true' or e->>'timingPassed' is distinct from 'true' or e->>'detailGain' is distinct from 'true' then raise exception 'machine_evidence_scope';end if;
 if not coalesce((e->>'frameCount')::integer between 5 and 152 and (e->>'minSsim')::numeric between .96 and 1.001 and (e->>'maxMae')::numeric between 0 and 6 and (e->>'maxLargeChange')::numeric between 0 and .025 and (e->>'minSourceDetail')::numeric>=2 and (e->>'meanDetailRatio')::numeric between 1.02 and 1.8 and (e->>'minDetailRatio')::numeric>=.98 and (e->>'maxDetailRatio')::numeric<=1.8 and (e->>'maxEdgeError')::numeric between 0 and 5 and (e->>'maxColorMae')::numeric between 0 and 7 and (e->>'maxColorLargeChange')::numeric between 0 and .025 and (e->>'hasAudio'='false' and e->'audio'='null'::jsonb or e->>'hasAudio'='true' and e->'audio'->>'pass'='true' and (e->'audio'->>'correlation')::numeric between .98 and 1.001 and (e->'audio'->>'energyRatio')::numeric between .8 and 1.25),false) then raise exception 'machine_evidence_thresholds';end if;
 reviewer:=encode(sha256(convert_to(jsonb_build_object('kind','machine','policy','enhance-full-frame-fidelity-v2','proof',e)::text,'UTF8')),'hex');
 select * into d from public.studio_special_edit_quality_decisions where reservation_id=p_id;
 if found then
  if (d.task_id,d.result_sha256,d.accepted,d.review_method,d.reviewer_sha256) is distinct from (p_task,p_sha,true,'machine_fidelity_v2',reviewer) then raise exception 'machine_decision_conflict';end if;
  if r.state='settled' then return jsonb_build_object('state','settled','idempotent',true);end if;
  raise exception 'machine_reconciliation_required';
 end if;
 if r.state<>'reserved' or not exists(select 1 from public.studio_video_edit_attempts a where a.reservation_id=p_id and a.provider_task_id=p_task and a.state='completed_review') or not exists(select 1 from public.studio_video_edit_cost_receipts c where c.reservation_id=p_id and c.task_id=p_task and c.outcome='delivered' and c.actual_micro_usd>0 and c.actual_micro_usd<=r.estimated_micro_usd) or not exists(select 1 from public.studio_video_edit_artifacts a where a.reservation_id=p_id and a.task_id=p_task and a.sha256=p_sha) or exists(select 1 from public.studio_video_edit_delivery_reviews where reservation_id=p_id) or exists(select 1 from public.studio_special_edit_rejections where reservation_id=p_id) then raise exception 'machine_result_unavailable';end if;
 select * into candidate from public.studio_special_edit_candidate_proofs where reservation_id=p_id and task_id=p_task and source_sha256=r.source_sha256 and result_sha256=p_sha for share;
 if not found or not candidate.audio_preserved or candidate.alpha_samples<>0 or candidate.alpha_mixed<>0 or candidate.caption_count<>0 then raise exception 'machine_candidate_missing';end if;
 insert into public.studio_special_edit_quality_decisions(reservation_id,task_id,result_sha256,accepted,reviewer_sha256,review_method) values(p_id,p_task,p_sha,true,reviewer,'machine_fidelity_v2');
 insert into public.studio_video_edit_delivery_reviews(reservation_id,operation,task_id,source_sha256,result_sha256,technical_verified,audio_preserved,semantic_verified,alpha_samples,alpha_mixed,caption_count,review_method) values(p_id,'enhance',p_task,r.source_sha256,p_sha,true,candidate.audio_preserved,false,0,0,0,'machine_fidelity_v2');
 return public.studio_special_customer_finish(r.user_id,p_id,p_task);
end $machine$;
revoke all on function public.studio_enhance_machine_review_v2(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_enhance_machine_review_v2(uuid,text,text) to service_role;

revoke all on function public.studio_special_customer_finish(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_finish(uuid,uuid,text) to service_role;
commit;
