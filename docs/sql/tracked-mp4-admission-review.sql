-- Closed pilot candidate. Does not enable admission or create any job.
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
commit;
