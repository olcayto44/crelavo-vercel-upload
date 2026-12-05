
-- Read-only held queue preflight. No provider claim, no network, no release.
create function public.business_preflight_held_media(p_user uuid,p_queue uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare q public.business_media_queue%rowtype; t public.business_creative_terms%rowtype; v public.business_creative_video_jobs%rowtype; i public.business_creative_image_jobs%rowtype; vb public.business_creative_video_budgets%rowtype; ib public.business_creative_image_budgets%rowtype; a public.business_creative_image_tariffs%rowtype; rid uuid; spent numeric; result jsonb;
begin
 if p_user is null or p_queue is null then raise exception 'queue_not_available';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into q from public.business_media_queue where id=p_queue and user_id=p_user and state='held_for_review' for update;
 if not found then raise exception 'queue_not_available';end if;
 select * into t from public.business_creative_terms where id=q.term_id and user_id=p_user and status='active' and starts_at<=now() and ends_at>now() for update;
 if not found then raise exception 'creative_term_inactive';end if;
 if not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'business_payment_journal_review_required';end if;
 perform public.business_check_media_budget(p_user,q.term_id,q.period_index,0);
 if q.kind='video' then
 select * into v from public.business_creative_video_jobs where id=q.video_job_id and user_id=p_user and term_id=q.term_id and period_index=q.period_index and quote_hash=q.plan_hash and state='reserved' and actual_micro_usd is null;
 if not found or exists(select 1 from public.business_creative_video_attempts where job_id=q.video_job_id) or v.duration::text<>q.brief->>'duration' or v.aspect<>q.brief->>'aspect' then raise exception 'queue_job_review_required';end if;
 select * into vb from public.business_creative_video_budgets where term_id=q.term_id and user_id=p_user and period_index=q.period_index for update;
 if not found then raise exception 'creative_video_budget_unapproved';end if;
 select coalesce(sum(coalesce(actual_micro_usd,estimate_micro_usd)),0) into spent from public.business_creative_video_jobs where term_id=q.term_id and period_index=q.period_index;
 if spent>vb.cap_micro_usd then raise exception 'creative_video_cost_limit';end if;
 rid:=v.reservation_id;
 result:=jsonb_build_object('jobId',v.id,'cap',vb.cap_micro_usd,'evidence',vb.evidence_ref,'estimate',v.estimate_micro_usd);
 else
 select * into i from public.business_creative_image_jobs where id=q.image_job_id and user_id=p_user and term_id=q.term_id and period_index=q.period_index and plan_hash=q.plan_hash and state='reserved' and actual_micro_usd is null;
 if not found or exists(select 1 from public.business_creative_image_attempts where job_id=q.image_job_id) or i.workspace_id::text<>q.brief->>'brandId' then raise exception 'queue_job_review_required';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=i.workspace_id and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 select * into ib from public.business_creative_image_budgets where term_id=q.term_id and user_id=p_user and period_index=q.period_index for update;
 if not found or ib.tariff_version<>i.tariff_version then raise exception 'creative_image_budget_unapproved';end if;
 select * into a from public.business_creative_image_tariffs where version=i.tariff_version and enabled and max_micro_usd=i.estimate_micro_usd;
 if not found then raise exception 'creative_image_tariff_changed';end if;
 select coalesce(sum(coalesce(actual_micro_usd,estimate_micro_usd)),0) into spent from public.business_creative_image_jobs where term_id=q.term_id and period_index=q.period_index;
 if spent>ib.cap_micro_usd then raise exception 'creative_image_cost_limit';end if;
 rid:=i.reservation_id;
 result:=jsonb_build_object('jobId',i.id,'cap',ib.cap_micro_usd,'estimate',i.estimate_micro_usd,'tariff',jsonb_build_object('version',a.version,'maxMicroUSD',a.max_micro_usd,'evidenceRef',a.evidence_ref,'enabled',a.enabled));
 end if;
 if not exists(select 1 from public.business_creative_reservations r join public.business_creative_periods w on w.id=r.period_id where r.id=rid and r.user_id=p_user and r.status='reserved' and w.user_id=p_user and w.term_id=q.term_id and w.period_index=q.period_index and w.starts_at<=now() and w.ends_at>now() and ((q.kind='video' and r.images=0 and r.videos=1 and r.seconds=v.duration) or (q.kind='image' and r.images=1 and r.videos=0 and r.seconds=0))) then raise exception 'creative_reservation_inactive';end if;
 return result||jsonb_build_object('queueId',q.id,'termId',q.term_id,'period',q.period_index,'kind',q.kind,'planHash',q.plan_hash,'brief',q.brief,'packageId',t.package_id,'dispatchEnabled',false);
end $$;
revoke all on function public.business_preflight_held_media(uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_preflight_held_media(uuid,uuid) to service_role;
