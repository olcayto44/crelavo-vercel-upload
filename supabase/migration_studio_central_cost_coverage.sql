-- Live cost evidence only. Unknown charges remain NULL; estimates are separate.
-- No credit mutation, provider submission, user identifiers or cross-ledger grand total.
create or replace view public.studio_provider_cost_overview with (security_invoker=true) as
with evidence as (
 select 'video'::text as lane,'poyo'::text as provider,'magi-2'::text as operation,
 case when a.state='finished_review' and a.reported_credits=u.credits_amount and u.actual_usage_micro_usd=u.credits_amount*u.unit_micro_usd then u.actual_usage_micro_usd::bigint end as usage_micro_usd,
 null::bigint as invoice_micro_usd,null::bigint as estimated_micro_usd,
 (r.state='settled' and c.task_id=a.task_id and c.actual_micro_usd=u.actual_usage_micro_usd and c.receipt_sha256=u.receipt_sha256 and f.task_id=a.task_id) as settlement_verified
 from public.studio_video_live_reservations r
 join public.studio_video_live_attempts a on a.reservation_id=r.id and a.user_id=r.user_id
 left join public.studio_video_live_usage u on u.reservation_id=r.id and u.task_id=a.task_id
 left join public.studio_video_live_cost_proofs c on c.reservation_id=r.id
 left join public.studio_video_live_artifacts f on f.reservation_id=r.id and f.user_id=r.user_id
 union all
 select 'image',case when o.plan->>'provider' in ('minimax','openai','fal','stability','replicate') then o.plan->>'provider' else 'unknown' end,'image_generate',
 case when e.source='reviewed_provider_usage' then e.actual_micro_usd::bigint end,
 case when e.source='reviewed_provider_invoice' then e.actual_micro_usd::bigint end,
 null::bigint,(o.state='settled' and o.actual_micro_usd=e.actual_micro_usd and o.artifact is not null)
 from public.studio_image_operations o left join public.studio_image_cost_evidence e on e.request_id=o.request_id and e.provider_request_id=o.provider_request_id
 where o.state in ('claimed','artifact_cost_pending','reconcile_required','settled') or o.provider_request_id is not null
 union all
 select 'stage',case when s.receipt->>'provider' in ('minimax','stability') then s.receipt->>'provider' else 'unknown' end,s.operation,
 case when e.source='reviewed_provider_usage' then e.actual_micro_usd end,
 case when e.source='reviewed_provider_invoice' then e.actual_micro_usd end,
 null::bigint,(s.state='ready' and e.job_id is not null)
 from public.studio_stage_steps s join public.studio_stage_jobs j on j.id=s.job_id
 left join public.studio_stage_verified_costs e on e.job_id=s.job_id and e.ordinal=s.ordinal and e.user_id=j.user_id and e.claim_token=s.claim_token and e.plan_hash=j.plan_hash
 and e.provider=s.receipt->>'provider' and e.model=s.receipt->>'model' and e.provider_request_id=s.receipt->>'providerRequestId' and e.artifact_sha256=s.receipt->>'deliverySha256'
 where s.state in ('claimed','reconcile_required','ready') or s.receipt is not null
 union all
 select 'media',coalesce(a.provider,'unknown'),j.operation,
 case when e.source='reviewed_provider_usage' then e.actual_micro_usd::bigint end,
 case when e.source='reviewed_provider_invoice' then e.actual_micro_usd::bigint end,
 null::bigint,(j.state='settled' and e.job_id is not null and j.artifact_path is not null)
 from public.studio_media_live_jobs j
 left join public.studio_media_dispatch_attempts a on a.job_id=j.id
 left join public.studio_media_live_costs e on e.job_id=j.id and e.provider_request_id=j.provider_request_id and e.artifact_sha=j.artifact_sha
 where j.state in ('claimed','artifact_review','reconcile_required','settled') or j.provider_request_id is not null
 union all
 select 'video_edit','unverified',r.operation,null::bigint,null::bigint,null::bigint,false
 from public.studio_video_edit_reservations r join public.studio_video_edit_attempts a on a.reservation_id=r.id
 union all
 select 'website',case when w.receipt->>'provider' in ('openai','stability','minimax','replicate','fal','runway','gemini') then w.receipt->>'provider' else 'unknown' end,case when w.operation like 'text-%' then 'text' else 'image' end,
 null::bigint,null::bigint,case when w.state='metered' and w.provider_request_id is not null and w.receipt is not null then w.estimated_micro_usd::bigint end,false
 from public.website_provider_usage w
 union all
 -- A claimed probe is an attempt record, not proof of provider dispatch or spend.
 select 'probe',case split_part(p.kind,'_',1) when 'stability' then 'stability' when 'minimax' then 'minimax' when 'runway' then 'runway' when 'gemini' then 'gemini' else 'unknown' end,p.kind,
 null::bigint,null::bigint,null::bigint,false
 from public.studio_provider_probes p where p.claimed_at is not null
)
select lane,provider,operation,count(*)::bigint as recorded_attempts,
 count(*) filter(where usage_micro_usd is not null or invoice_micro_usd is not null)::bigint as cost_evidence_count,
 count(*) filter(where usage_micro_usd is null and invoice_micro_usd is null)::bigint as unconfirmed_cost_count,
 count(*) filter(where settlement_verified is true)::bigint as verified_settlement_count,
 sum(usage_micro_usd)::bigint as usage_micro_usd,sum(invoice_micro_usd)::bigint as invoice_micro_usd,
 sum(estimated_micro_usd)::bigint as estimated_micro_usd
 from evidence group by lane,provider,operation;
revoke all on public.studio_provider_cost_overview from public,anon,authenticated,service_role;
grant select on public.studio_provider_cost_overview to service_role;