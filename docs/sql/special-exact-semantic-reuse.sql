-- Exact-content approval reuse only. Never infer semantic correctness from technical metrics.
begin;
create or replace function public.studio_special_reuse_review_v1(p_id uuid,p_task text,p_sha text)
returns jsonb language plpgsql security definer set search_path='' as $reuse$
declare r public.studio_video_edit_reservations%rowtype; prior_id uuid; prior_digest text; cfg jsonb; evidence jsonb; decision jsonb;
begin
 if p_id is null or p_task is null or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' then raise exception 'reuse_scope'; end if;
 select value into cfg from public.platform_configs where key='special_exact_semantic_reuse_v1';
 if cfg->>'enabled' is distinct from 'true' or cfg->>'policy' is distinct from 'same-owner-exact-content-v1' then return jsonb_build_object('state','manual_review','reason','closed'); end if;
 select * into r from public.studio_video_edit_reservations where id=p_id and operation in ('background','object','subtitles');
 if not found then return jsonb_build_object('state','manual_review','reason','operation'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||r.user_id::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id for update;
 if r.state<>'reserved' or not exists(select 1 from public.studio_video_edit_attempts a join public.studio_video_edit_artifacts f using(reservation_id) join public.studio_video_edit_cost_receipts c using(reservation_id) join public.studio_special_edit_candidate_proofs v using(reservation_id) where a.reservation_id=p_id and a.provider_task_id=p_task and a.state='completed_review' and f.task_id=p_task and f.sha256=p_sha and c.task_id=p_task and c.outcome='delivered' and c.actual_micro_usd>0 and c.actual_micro_usd<=r.estimated_micro_usd and v.task_id=p_task and v.source_sha256=r.source_sha256 and v.result_sha256=p_sha and v.audio_preserved) then return jsonb_build_object('state','manual_review','reason','candidate'); end if;
 select old.id,d.reviewer_sha256 into prior_id,prior_digest
 from public.studio_video_edit_reservations old
 join public.studio_special_edit_orders po on po.reservation_id=old.id
 join public.studio_special_edit_orders co on co.reservation_id=r.id
 join public.studio_video_edit_delivery_reviews v on v.reservation_id=old.id
 join public.studio_special_edit_quality_decisions d on d.reservation_id=old.id
 join public.studio_video_edit_artifacts f on f.reservation_id=old.id
 where old.id<>r.id and old.state='settled' and old.user_id=r.user_id and old.project_id=r.project_id and old.operation=r.operation and old.source_sha256=r.source_sha256
 and po.model=co.model and po.object_prompt is not distinct from co.object_prompt and po.source_duration_ms=co.source_duration_ms
 and v.review_method='semantic_review' and v.technical_verified and v.semantic_verified and v.audio_preserved and v.operation=r.operation
 and v.source_sha256=r.source_sha256 and v.result_sha256=p_sha and f.sha256=p_sha and f.task_id=v.task_id and d.task_id=v.task_id and d.result_sha256=p_sha and d.accepted and d.review_method='semantic_review'
 and not exists(select 1 from public.platform_configs k where k.key='special_exact_semantic_reuse_v1:'||old.id::text)
 order by v.reviewed_at desc limit 1;
 if not found then return jsonb_build_object('state','manual_review','reason','no_identical_review'); end if;
 evidence:=jsonb_build_object('policy','same-owner-exact-content-v1','reservationId',r.id,'taskId',p_task,'operation',r.operation,'sourceSha',r.source_sha256,'resultSha',p_sha,'originalReviewReservationId',prior_id,'originalReviewerSha',prior_digest);
 insert into public.platform_configs(key,value,description) values('special_exact_semantic_reuse_v1:'||r.id::text,evidence,'Exact reuse of prior independently approved content, not a new semantic review');
 decision:=public.studio_special_customer_review(p_id,p_task,p_sha,true,encode(sha256(convert_to(evidence::text,'UTF8')),'hex'));
 return decision;
end $reuse$;
revoke all on function public.studio_special_reuse_review_v1(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_reuse_review_v1(uuid,text,text) to service_role;
commit;
