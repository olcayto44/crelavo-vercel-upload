-- Only the three reviewed special lanes may be opened. Object removal stays closed.
-- This is a capped provisional business release, NOT evidence of settled net proceeds.
begin;
alter table public.studio_special_edit_terms add column if not exists commercial_basis text not null default 'verified_net' check(commercial_basis in ('verified_net','provisional_budgeted'));
do $guard$ begin
 if exists(select 1 from public.studio_video_edit_reservations where state in ('reserved','reconcile_required') and operation<>'upscale') or exists(select 1 from public.studio_video_edit_tariffs where enabled and operation<>'upscale') or exists(select 1 from public.studio_special_edit_terms where approved) then raise exception 'special_release_scope_review';end if;
end $guard$;
alter table public.studio_video_edit_tariffs drop constraint studio_video_edit_tariff_release_gate;
alter table public.studio_video_edit_tariffs add constraint studio_video_edit_tariff_release_gate check (not enabled or (max_seconds=5 and min_billable_seconds=1 and (
(operation='upscale' and model='fal-ai/bytedance-upscaler/upscale/video' and (version,target,credits_per_second,micro_usd_per_second) in (('draft-upscale-1080p-v1','1080p',10,7200),('draft-upscale-2k-v1','2k',20,14400),('draft-upscale-4k-v1','4k',40,28800)))
or (operation='enhance' and model='topaz/upscale/video/precision' and version='bounded-enhance-v1' and target='1080p' and credits_per_second=250 and micro_usd_per_second=100000)
or (operation='background' and model='bria/video/background-removal/v3' and version='bounded-background-v1' and target is null and credits_per_second=150 and micro_usd_per_second=60000)
or (operation='subtitles' and model='fal-ai/elevenlabs/speech-to-text/scribe-v2' and version='bounded-subtitles-v1' and target is null and credits_per_second=60 and micro_usd_per_second=10000))));
create or replace function public.studio_special_release_three_v1(p_rates jsonb)
returns jsonb language plpgsql security definer set search_path='' as $release$
declare approval jsonb; rate_sha text; policy_sha text; r record; t uuid; accepted text; expiry timestamptz;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 select value into approval from public.platform_configs where key='special_three_bounded_release_v1' for update;
 if approval->>'state'='released' then return jsonb_build_object('state','already_released');end if;
 if approval->>'state' is distinct from 'approved' or approval->>'basis' is distinct from 'provisional_budgeted' or approval->>'policy' is distinct from 'three-model-20261210-v1' then raise exception 'special_release_not_approved';end if;
 expiry:=(approval->>'expiresAt')::timestamptz;
 if expiry is null or expiry<=now() or expiry>now()+interval '60 minutes' then raise exception 'special_release_expired';end if;
 if jsonb_typeof(p_rates) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_rates))<>3 then raise exception 'special_rate_evidence';end if;
 if exists(select 1 from public.studio_video_edit_tariffs where enabled and operation<>'upscale') or exists(select 1 from public.studio_special_edit_terms where approved) or exists(select 1 from public.studio_video_edit_reservations where operation<>'upscale' and state in ('reserved','reconcile_required')) then raise exception 'special_release_conflict';end if;
 -- The caller must be the pinned production worker, after its authenticated account-price checks.
 -- Prices and the exact units are checked again here. Historical evidence is not a live rate.
 for r in select * from (values
 ('enhance','topaz/upscale/video/precision','bounded-enhance-v1','1080p','bounded_job','units',10000,100000,250,'6637fc26366d087c4b866077b0c27fc2d9b0de34d8f4a8b08a46bb5ebfec68df'),
 ('background','bria/video/background-removal/v3','bounded-background-v1',null,'rounded_seconds','seconds',60000,60000,150,'546899c4862adb0e79ebfd5a7a252b0cf3bb65e17e8a928b34966e910b8aebba'),
 ('subtitles','fal-ai/elevenlabs/speech-to-text/scribe-v2','bounded-subtitles-v1',null,'bounded_job','minutes',10000,10000,60,'a796bdc2035afe17776f10fb58852add988a52bf3e4c50187d9e18aeff500077')
 ) as x(op,model,version,target,basis,unit,rate_cap,cost,credits,receipt_sha)
 loop
  if p_rates->r.op->>'unit' is distinct from r.unit or coalesce(p_rates->r.op->>'rate','') !~ '^[0-9]{1,6}$' or (p_rates->r.op->>'rate')::integer not between 1 and r.rate_cap then raise exception 'special_rate_changed';end if;
  -- Receipt hash identifies the already validated isolated output/billing record.
  -- Each future output still requires exact-result quality review and actual receipt.
  accepted:=r.receipt_sha;
  rate_sha:=encode(sha256(convert_to(jsonb_build_object('model',r.model,'price',p_rates->r.op,'checkedAt',now())::text,'UTF8')),'hex');
  policy_sha:=encode(sha256(convert_to(jsonb_build_object('basis','provisional_budgeted','assumed_floor_micro_usd',1000,'overhead_allowance_micro_usd',20000,'target_margin_bps',3000,'credits',r.credits,'cost_cap',r.cost,'net_proceeds_verified',false,'release','three-model-20261210-v1')::text,'UTF8')),'hex');
  if exists(select 1 from public.studio_video_edit_tariffs where operation=r.op and version=r.version) then raise exception 'special_tariff_conflict';end if;
  insert into public.studio_video_edit_tariffs(version,operation,model,target,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled,evidence)
   values(r.version,r.op,r.model,r.target,r.cost,r.credits,1,5,false,'Bounded release: authenticated account rate and isolated receipt; actual charge basis in special terms') returning id into t;
  insert into public.studio_special_edit_terms(tariff_id,billing_basis,cost_per_unit_micro_usd,credits_per_unit,max_duration_ms,max_pixels,max_edge,account_rate_evidence,commercial_evidence,provider_acceptance_evidence,net_credit_floor_micro_usd,overhead_per_job_micro_usd,margin_bps,approved,commercial_basis)
   values(t,r.basis,r.cost,r.credits,5000,921600,1280,rate_sha,policy_sha,accepted,1000,20000,3000,true,'provisional_budgeted');
  update public.studio_video_edit_tariffs set enabled=true where id=t;
 end loop;
 update public.platform_configs set value=approval||jsonb_build_object('state','released','rates',p_rates,'releasedAt',now(),'netProceedsVerified',false,'qualityReviewRequired',true),updated_at=now() where key='special_three_bounded_release_v1';
 return jsonb_build_object('state','released','operations',3,'netProceedsVerified',false,'qualityReviewRequired',true);
end $release$;
revoke all on function public.studio_special_release_three_v1(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_release_three_v1(jsonb) to service_role;
commit;
