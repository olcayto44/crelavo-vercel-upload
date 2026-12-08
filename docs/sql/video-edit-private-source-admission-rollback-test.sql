begin;
create or replace function public.studio_tracked_mp4_admit(p_user uuid,p_project uuid,p_version uuid,p_request uuid)
returns jsonb language plpgsql set search_path='' as $$
declare t jsonb; old public.studio_render_jobs%rowtype; j public.studio_render_jobs%rowtype; c jsonb; total numeric:=0; asset_bytes bigint:=0; n bigint;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-tracked-mp4-pilot-v1',0));
 select * into old from public.studio_render_jobs where user_id=p_user and request_id=p_request;
 if found then if old.project_id<>p_project or old.timeline_version_id<>p_version then raise exception 'render_request_conflict';end if;return jsonb_build_object('id',old.id,'status',old.status);end if;
 select v.timeline into t from public.studio_timeline_versions v join public.studio_projects p on p.id=v.project_id and p.user_id=v.user_id where v.id=p_version and v.user_id=p_user and v.project_id=p_project and p.category='video_clipping' and p.status<>'archived';
 if not found or t->>'ratio' is distinct from '9:16' or jsonb_typeof(t->'clips') is distinct from 'array' or jsonb_array_length(t->'clips') not between 1 and 3 then raise exception 'render_scope';end if;
 if coalesce(t->>'musicPath','')<>'' or coalesce(t->>'voicePath','')<>'' or coalesce(jsonb_array_length(t->'imageLayers'),0)>0 then raise exception 'pilot_layers_not_supported';end if;
 for c in select value from jsonb_array_elements(t->'clips') loop
  if jsonb_typeof(c->'subjectTrack') is distinct from 'object' or jsonb_typeof(c->'subjectTrack'->'points') is distinct from 'array' or jsonb_array_length(c->'subjectTrack'->'points') not between 2 and 122 then raise exception 'track_required';end if;
  if jsonb_typeof(c->'start') is distinct from 'number' or jsonb_typeof(c->'end') is distinct from 'number' or (c->>'start')::numeric<0 or (c->>'end')::numeric<=(c->>'start')::numeric or (c->>'end')::numeric-(c->>'start')::numeric>30 or coalesce((c->>'speed')::numeric,1) not in (.5,.75,1,1.25,1.5,2) then raise exception 'clip_duration_scope';end if;
  total:=total+((c->>'end')::numeric-(c->>'start')::numeric)/coalesce((c->>'speed')::numeric,1);
  select a.byte_size into n from public.studio_assets a join storage.objects o on o.bucket_id=a.bucket_id and o.name=a.object_path join storage.buckets b on b.id=o.bucket_id and not b.public
  where a.user_id=p_user and a.project_id=p_project and a.bucket_id='studio-private' and a.object_path=c->>'path' and a.kind='video' and a.content_type='video/mp4'
  and split_part(a.object_path,'/',1)=p_user::text and split_part(a.object_path,'/',2)=p_project::text
  and a.byte_size between 32 and 50000000 and o.metadata->>'size'=a.byte_size::text and o.metadata->>'mimetype'='video/mp4' limit 1;
  if not found or n is null or n<1 then raise exception 'asset_scope';end if;asset_bytes:=asset_bytes+n;
 end loop;
 if total is null or total<=0 or total>30 or asset_bytes>50000000 then raise exception 'pilot_limits';end if;
 if exists(select 1 from public.studio_render_jobs where status in ('queued','processing')) or (select count(*) from public.studio_render_jobs where created_at>now()-interval '24 hours')>=4 or exists(select 1 from public.studio_render_jobs where user_id=p_user and created_at>now()-interval '24 hours') then raise exception 'pilot_queue_limit';end if;
 insert into public.studio_render_jobs(user_id,project_id,timeline_version_id,request_id,format,status,max_attempts) values(p_user,p_project,p_version,p_request,'mp4','queued',1) returning * into j;
 return jsonb_build_object('id',j.id,'status',j.status);
end $$;
revoke all on function public.studio_tracked_mp4_admit(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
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
do $t$ declare a public.studio_assets%rowtype; v uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); payload jsonb; result jsonb; blocked boolean; missing text; fake uuid:=gen_random_uuid(); other_user uuid; begin
 select x.* into a from public.studio_assets x join storage.objects o on o.bucket_id=x.bucket_id and o.name=x.object_path join auth.users u on u.id=x.user_id and u.raw_app_meta_data->>'crelavo_fixture'='magi2-two-customer-v1' where x.kind='video' and x.content_type='video/mp4' and o.metadata->>'size'=x.byte_size::text limit 1;
 if not found then raise exception 'isolated_fixture_required';end if;
 select id into other_user from auth.users where raw_app_meta_data->>'crelavo_fixture'='magi2-two-customer-v1' and id<>a.user_id limit 1;
 update public.studio_projects set category='video_clipping' where id=a.project_id and user_id=a.user_id;
 missing:=a.user_id::text||'/'||a.project_id::text||'/missing-fixture-'||fake::text||'.mp4';
 insert into public.studio_assets(id,user_id,project_id,kind,content_type,byte_size,object_path) values(fake,a.user_id,a.project_id,'video','video/mp4',a.byte_size,missing);
 payload:=jsonb_build_object('ratio','9:16','clips',jsonb_build_array(jsonb_build_object('path',missing,'start',0,'end',0.5,'speed',1,'subjectTrack',jsonb_build_object('points',jsonb_build_array(jsonb_build_object('at',0,'x',0.5,'y',0.5),jsonb_build_object('at',0.25,'x',0.5,'y',0.5),jsonb_build_object('at',0.5,'x',0.5,'y',0.5))))));
 insert into public.studio_timeline_versions(id,user_id,project_id,version_number,timeline) values(v,a.user_id,a.project_id,1,payload);
 blocked:=false;begin perform public.studio_tracked_mp4_admit(a.user_id,a.project_id,v,req);exception when others then if sqlerrm='asset_scope' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'missing_object_admitted';end if;
 update public.studio_timeline_versions set timeline=jsonb_set(payload,'{clips,0,path}',to_jsonb(a.object_path)) where id=v;
 update public.studio_assets set byte_size=a.byte_size+1 where id=a.id;
 blocked:=false;begin perform public.studio_tracked_mp4_admit(a.user_id,a.project_id,v,req);exception when others then if sqlerrm='asset_scope' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'forged_size_admitted';end if;
 update public.studio_assets set byte_size=a.byte_size where id=a.id;
 blocked:=false;begin perform public.studio_tracked_mp4_admit(other_user,a.project_id,v,req);exception when others then if sqlerrm='render_scope' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'cross_owner_admitted';end if;
 result:=public.studio_tracked_mp4_admit(a.user_id,a.project_id,v,req);if result->>'status'<>'queued' then raise exception 'verified_source_denied';end if;
 if public.studio_tracked_mp4_admit(a.user_id,a.project_id,v,req)<>result then raise exception 'replay_changed';end if;
 if has_function_privilege('service_role','public.studio_tracked_mp4_admit(uuid,uuid,uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','public.studio_tracked_mp4_admit(uuid,uuid,uuid,uuid)','EXECUTE') then raise exception 'closed_grant_failed';end if;
 end $t$;
select 'PASS private real source, missing object rejection, forged size rejection, owner scope, replay, closed grant' result;
rollback;