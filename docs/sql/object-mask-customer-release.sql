-- Separate mask-model release migration. Requires matching Studio and worker deploys before activation.
-- Keep all other tariffs and owner review unchanged. No tariff is enabled by this migration.
begin;
do $$ begin if exists(select 1 from public.studio_special_edit_orders where operation='object') or exists(select 1 from public.studio_video_edit_tariffs where operation='object' and enabled) then raise exception 'object_migration_scope';end if;end $$;
alter table public.studio_video_edit_tariffs drop constraint studio_video_edit_tariff_release_gate;
alter table public.studio_video_edit_tariffs add constraint studio_video_edit_tariff_release_gate check (not enabled or (max_seconds=5 and min_billable_seconds=1 and (
(operation='upscale' and model='fal-ai/bytedance-upscaler/upscale/video' and (version,target,credits_per_second,micro_usd_per_second) in (('draft-upscale-1080p-v1','1080p',10,7200),('draft-upscale-2k-v1','2k',20,14400),('draft-upscale-4k-v1','4k',40,28800)))
or (operation='enhance' and model='topaz/upscale/video/precision' and version='bounded-enhance-v1' and target='1080p' and credits_per_second=250 and micro_usd_per_second=100000)
or (operation='background' and model='bria/video/background-removal/v3' and version='bounded-background-v1' and target is null and credits_per_second=150 and micro_usd_per_second=60000)
or (operation='subtitles' and model='fal-ai/elevenlabs/speech-to-text/scribe-v2' and version='bounded-subtitles-v1' and target is null and credits_per_second=60 and micro_usd_per_second=10000)
or (operation='object' and model='bria/bria_video_eraser/erase/mask' and version='bounded-object-mask-v1' and target is null and credits_per_second=250 and micro_usd_per_second=140000))));

create or replace function public.studio_special_customer_enqueue(p_user uuid,p_id uuid,p_project uuid,p_asset uuid,p_sha text,p_quote text,p_tariff uuid,p_version text,p_operation text,p_prompt text,p_credits integer,p_cost bigint,p_request text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_video_edit_reservations%rowtype; o public.studio_special_edit_orders%rowtype; t public.studio_video_edit_tariffs%rowtype; s public.studio_special_edit_terms%rowtype; f public.studio_video_edit_proofs%rowtype; w public.credit_balances%rowtype; units integer; secs integer; used bigint; model text;
begin
 if p_user is null or p_id is null or p_project is null or p_asset is null or p_tariff is null or p_operation not in ('enhance','background','object','subtitles') or p_operation is null or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' or coalesce(p_quote,'') !~ '^[a-f0-9]{64}$' or coalesce(p_request,'') !~ '^[a-f0-9]{64}$' or p_credits is null or p_credits<=0 or p_cost is null or p_cost<=0 or p_cost>700000 or (p_operation='object' and (p_prompt is null or length(trim(p_prompt)) not between 1 and 500 or p_prompt<>trim(p_prompt) or p_prompt !~ '^mask:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[a-f0-9]{64}$')) or (p_operation<>'object' and p_prompt is not null) then raise exception 'special_invalid_request';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'special_owner_required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id for update;
 if found then
  select * into o from public.studio_special_edit_orders where reservation_id=p_id;
  if not found or (r.user_id,r.project_id,r.asset_id,r.source_sha256,r.quote_hash,r.tariff_id,r.tariff_version,r.operation,r.credits,r.estimated_micro_usd,o.object_prompt,o.request_hash) is distinct from (p_user,p_project,p_asset,p_sha,p_quote,p_tariff,p_version,p_operation,p_credits,p_cost,p_prompt,p_request) then raise exception 'special_reservation_conflict';end if;
  return jsonb_build_object('id',p_id,'state',r.state,'credits',r.credits,'idempotent',true);
 end if;
 model:=case p_operation when 'enhance' then 'topaz/upscale/video/precision' when 'background' then 'bria/video/background-removal/v3' when 'object' then 'bria/bria_video_eraser/erase/mask' else 'fal-ai/elevenlabs/speech-to-text/scribe-v2' end;
 select * into t from public.studio_video_edit_tariffs where id=p_tariff and version=p_version and operation=p_operation and enabled for share;
 if not found or t.model<>model then raise exception 'special_tariff_closed';end if;
 select * into s from public.studio_special_edit_terms where tariff_id=t.id and approved for share;
 if not found or (s.billing_basis='rounded_seconds') is distinct from (p_operation in ('background','object')) then raise exception 'special_terms_closed';end if;
 select * into f from public.studio_video_edit_proofs where asset_id=p_asset and user_id=p_user and project_id=p_project and sha256=p_sha and proof_version=1 and mime='video/mp4' and verified_at between now()-interval '24 hours' and now() for share;
 if not found or f.duration_ms>least(s.max_duration_ms,t.max_seconds*1000) or f.bytes>50000000 or f.width::bigint*f.height>s.max_pixels or greatest(f.width,f.height)>s.max_edge or (p_operation='object' and f.duration_ms not between 500 and 4999) then raise exception 'special_source_review';end if;
 if not exists(select 1 from public.studio_assets a join public.studio_projects p on p.id=a.project_id and p.user_id=a.user_id join public.studio_upscale_source_jobs j on j.asset_id=a.id and j.user_id=a.user_id and j.project_id=a.project_id join storage.objects x on x.bucket_id=a.bucket_id and x.name=a.object_path join storage.buckets b on b.id=x.bucket_id and not b.public where a.id=p_asset and a.user_id=p_user and a.project_id=p_project and p.status<>'archived' and p.category in ('video_tools','video_clipping') and a.bucket_id='studio-private' and a.kind='video' and a.content_type='video/mp4' and a.byte_size=f.bytes and x.metadata->>'size'=a.byte_size::text and x.metadata->>'mimetype'='video/mp4' and j.state='verified' and j.object_path=a.object_path and j.bytes=a.byte_size and split_part(a.object_path,'/',1)=p_user::text and split_part(a.object_path,'/',2)=p_project::text) then raise exception 'special_source_changed';end if;
 if p_operation='object' and not exists(select 1 from public.studio_video_edit_proofs m join public.studio_assets a on a.id=m.asset_id and a.user_id=m.user_id and a.project_id=m.project_id join public.studio_upscale_source_jobs j on j.asset_id=a.id and j.user_id=a.user_id and j.project_id=a.project_id join storage.objects x on x.bucket_id=a.bucket_id and x.name=a.object_path join storage.buckets b on b.id=x.bucket_id and not b.public where m.asset_id::text=split_part(p_prompt,':',2) and m.asset_id<>p_asset and m.user_id=p_user and m.project_id=p_project and m.sha256=split_part(p_prompt,':',3) and m.sha256<>f.sha256 and m.width=f.width and m.height=f.height and abs(m.duration_ms-f.duration_ms)<=100 and m.verified_at between now()-interval '24 hours' and now() and m.proof_version=1 and m.mime='video/mp4' and a.bucket_id='studio-private' and a.kind='video' and a.content_type='video/mp4' and a.byte_size=m.bytes and j.state='verified' and j.object_path=a.object_path and j.bytes=a.byte_size and x.metadata->>'size'=a.byte_size::text and x.metadata->>'mimetype'='video/mp4' and split_part(a.object_path,'/',1)=p_user::text and split_part(a.object_path,'/',2)=p_project::text) then raise exception 'special_mask_source_review';end if;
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
revoke all on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint,text) to service_role;
-- One-time activation only after production web and worker releases are verified.
create or replace function public.studio_object_mask_release_v1(p_rate integer,p_unit text)
returns jsonb language plpgsql security definer set search_path='' as $release$
declare approval jsonb; tariff uuid; rate_sha text; policy_sha text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 select value into approval from public.platform_configs where key='object_mask_bounded_release_v1' for update;
 if approval->>'state'='released' then return jsonb_build_object('state','already_released');end if;
 if approval->>'state' is distinct from 'approved' or approval->>'basis' is distinct from 'provisional_budgeted' or approval->>'policy' is distinct from 'mask-model-20261211-v1' or approval->>'webWorkerVerified' is distinct from 'true' or (approval->>'expiresAt')::timestamptz is null or (approval->>'expiresAt')::timestamptz<=now() or (approval->>'expiresAt')::timestamptz>now()+interval '60 minutes' then raise exception 'object_mask_release_not_approved';end if;
 if p_rate is null or p_rate not between 1 and 140000 or p_unit is distinct from 'seconds' then raise exception 'object_mask_rate_changed';end if;
 if exists(select 1 from public.studio_video_edit_tariffs where operation='object' and enabled) or exists(select 1 from public.studio_video_edit_reservations where state in ('reserved','reconcile_required') and operation='object') then raise exception 'object_mask_release_scope';end if;
 rate_sha:=encode(sha256(convert_to(jsonb_build_object('model','bria/bria_video_eraser/erase/mask','rate',p_rate,'unit',p_unit,'checkedAt',now())::text,'UTF8')),'hex');
 policy_sha:=encode(sha256(convert_to(jsonb_build_object('basis','provisional_budgeted','assumed_floor_micro_usd',1000,'overhead_allowance_micro_usd',20000,'target_margin_bps',3000,'credits_per_second',250,'cost_cap_per_second',140000,'net_proceeds_verified',false,'release','mask-model-20261211-v1')::text,'UTF8')),'hex');
 insert into public.studio_video_edit_tariffs(version,operation,model,target,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled,evidence) values('bounded-object-mask-v1','object','bria/bria_video_eraser/erase/mask',null,140000,250,1,5,false,'Isolated mask pilot: geometry, audio and known-object removal verified; real account rate required') returning id into tariff;
 insert into public.studio_special_edit_terms(tariff_id,billing_basis,cost_per_unit_micro_usd,credits_per_unit,max_duration_ms,max_pixels,max_edge,account_rate_evidence,commercial_evidence,provider_acceptance_evidence,net_credit_floor_micro_usd,overhead_per_job_micro_usd,margin_bps,approved,commercial_basis) values(tariff,'rounded_seconds',140000,250,4999,921600,1280,rate_sha,policy_sha,'ed5be4498ca7a6a341d6101a08af054f72661f36227db3d46eb4bb8bc83f1f4f',1000,20000,3000,true,'provisional_budgeted');
 update public.studio_video_edit_tariffs set enabled=true where id=tariff;
 update public.platform_configs set value=approval||jsonb_build_object('state','released','rate',p_rate,'releasedAt',now(),'netProceedsVerified',false,'qualityReviewRequired',true),updated_at=now() where key='object_mask_bounded_release_v1';
 return jsonb_build_object('state','released','netProceedsVerified',false,'qualityReviewRequired',true);
end $release$;
revoke all on function public.studio_object_mask_release_v1(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_object_mask_release_v1(integer,text) to service_role;

commit;
