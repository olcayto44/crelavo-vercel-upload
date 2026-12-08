-- Customer Upscale admission candidate. Does NOT activate tariffs, remove the
-- existing tariff release constraint, or grant execution to runtime roles.
-- Apply and test separately in the isolated database before reviewing release.
begin;
create or replace function public.studio_upscale_customer_enqueue(
 p_user uuid,p_id uuid,p_project uuid,p_asset uuid,p_sha text,p_quote text,
 p_tariff uuid,p_version text,p_target text,p_credits integer,p_cost bigint,p_request text
) returns jsonb language plpgsql set search_path to '' as $fn$
declare out jsonb; existing public.studio_video_edit_reservations%rowtype;
 rel public.studio_video_edit_releases%rowtype; used bigint;
begin
 if p_user is null or p_id is null or p_project is null or p_asset is null or p_tariff is null
 or p_target is null or p_target not in ('1080p','2k','4k') or p_request is null or p_request !~ '^[a-f0-9]{64}$'
 or p_cost is null or p_cost<=0 or p_cost>144000 or p_credits is null or p_credits<=0 then raise exception 'upscale_request_invalid';end if;
 -- Same lock order as the existing claim function. The hold and release insert
 -- commit together; concurrent admission cannot exceed the pilot global cap.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-upscale-global-budget-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||p_user::text,0));
 select * into existing from public.studio_video_edit_reservations where id=p_id for update;
 if found then
  if (existing.user_id,existing.project_id,existing.asset_id,existing.source_sha256,existing.quote_hash,existing.tariff_id,existing.tariff_version,existing.operation,existing.target,existing.credits,existing.estimated_micro_usd)
   is distinct from (p_user,p_project,p_asset,p_sha,p_quote,p_tariff,p_version,'upscale'::text,p_target,p_credits,p_cost) then raise exception 'upscale_reservation_conflict';end if;
  select * into rel from public.studio_video_edit_releases where reservation_id=p_id;
  if not found or rel.request_hash is distinct from p_request or rel.max_micro_usd is distinct from p_cost then raise exception 'upscale_release_review';end if;
  return jsonb_build_object('id',p_id,'state',existing.state,'credits',existing.credits,'idempotent',true);
 end if;
 if not exists(select 1 from public.studio_video_edit_tariffs t where t.id=p_tariff and t.version=p_version and t.operation='upscale' and t.target=p_target and t.enabled and t.max_seconds<=5 and t.min_billable_seconds=1) then raise exception 'upscale_tariff_disabled';end if;
 if exists(select 1 from public.studio_video_edit_reservations where operation='upscale' and state in ('reserved','reconcile_required')) then raise exception 'upscale_queue_busy';end if;
 if not exists(select 1 from public.studio_video_edit_proofs p join public.studio_upscale_source_jobs j on j.asset_id=p.asset_id and j.user_id=p.user_id and j.project_id=p.project_id join public.studio_assets a on a.id=p.asset_id and a.user_id=p.user_id and a.project_id=p.project_id join storage.objects o on o.bucket_id=a.bucket_id and o.name=a.object_path join storage.buckets b on b.id=o.bucket_id and not b.public join public.studio_projects pr on pr.id=a.project_id and pr.user_id=a.user_id where p.asset_id=p_asset and p.user_id=p_user and p.project_id=p_project and pr.status<>'archived' and pr.category in ('video_tools','video_clipping') and a.bucket_id='studio-private' and a.kind='video' and a.content_type='video/mp4' and a.byte_size between 32 and 50000000 and o.metadata->>'size'=a.byte_size::text and o.metadata->>'mimetype'='video/mp4' and p.bytes=a.byte_size and split_part(a.object_path,'/',1)=p_user::text and split_part(a.object_path,'/',2)=p_project::text and p.sha256=p_sha and p.verified_at>=now()-interval '24 hours' and p.verified_at<=now() and j.state='verified' and j.object_path=a.object_path and j.bytes=a.byte_size and least(p.width,p.height)<case p_target when '1080p' then 1080 when '2k' then 1440 else 2160 end) then raise exception 'upscale_source_review';end if;
 select coalesce(sum(greatest(x.estimated_micro_usd,coalesce(c.actual_micro_usd,0))),0) into used from public.studio_video_edit_attempts a join public.studio_video_edit_reservations x on x.id=a.reservation_id left join public.studio_video_edit_cost_receipts c on c.reservation_id=x.id where x.operation='upscale' and a.created_at>=now()-interval '24 hours';
 if used+p_cost>288000 then raise exception 'upscale_daily_limit';end if;
 out:=public.studio_video_edit_live_reserve(p_user,p_id,p_project,p_asset,p_sha,p_quote,p_tariff,p_version,'upscale',p_target,p_credits,p_cost);
 if out->>'state'='insufficient' then return out;end if;
 if out->>'state' is distinct from 'reserved' or out->>'id' is distinct from p_id::text then raise exception 'upscale_reserve_unconfirmed';end if;
 insert into public.studio_video_edit_releases(reservation_id,request_hash,max_micro_usd,expires_at,evidence) values(p_id,p_request,p_cost,now()+interval '15 minutes','customer-confirmed-upscale-v1:'||p_quote);
 return out;
end $fn$;
revoke all on function public.studio_upscale_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,integer,bigint,text) from public,anon,authenticated,service_role;
commit;
