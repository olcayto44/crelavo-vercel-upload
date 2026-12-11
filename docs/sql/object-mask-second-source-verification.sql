begin;
CREATE OR REPLACE FUNCTION public.studio_upscale_source_request(p_user uuid, p_project uuid, p_asset uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.studio_assets%rowtype; j public.studio_upscale_source_jobs%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('upscale-source-queue-v1',0));
 if not exists(select 1 from public.studio_upscale_source_release where singleton and enabled) then return jsonb_build_object('state','closed');end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then return jsonb_build_object('state','denied');end if;
 select x.* into a from public.studio_assets x join public.studio_projects p on p.id=x.project_id and p.user_id=x.user_id where x.id=p_asset and x.user_id=p_user and p.id=p_project and p.category in ('video_tools','video_clipping') and p.status<>'archived' and x.kind='video' and x.bucket_id='studio-private' and x.content_type='video/mp4' and x.byte_size between 32 and 50000000 and x.object_path ~ ('^'||p_user::text||'/'||p_project::text||'/[0-9a-fA-F-]{36}[.]mp4$');
 if not found then return jsonb_build_object('state','denied');end if;
 select * into j from public.studio_upscale_source_jobs where user_id=p_user and asset_id=p_asset and project_id=p_project and created_at>now()-interval '24 hours' order by created_at desc limit 1;
 if found then return jsonb_build_object('state',j.state,'id',j.id);end if;
 -- Permit second asset only in same project with a verified first source and active mask model.
 if (select count(*) from public.studio_upscale_source_jobs where created_at>now()-interval '24 hours')>=12 then return jsonb_build_object('state','limit');end if;
 if exists(select 1 from public.studio_upscale_source_jobs where user_id=p_user and created_at>now()-interval '24 hours') and (
  (select count(*) from public.studio_upscale_source_jobs where user_id=p_user and created_at>now()-interval '24 hours')>=2
  or not exists(select 1 from public.studio_upscale_source_jobs where user_id=p_user and project_id=p_project and asset_id<>p_asset and state='verified' and created_at>now()-interval '24 hours')
  or not exists(select 1 from public.studio_video_edit_tariffs t join public.studio_special_edit_terms s on s.tariff_id=t.id and s.approved where t.operation='object' and t.model='bria/bria_video_eraser/erase/mask' and t.enabled)
 ) then return jsonb_build_object('state','limit');end if;
 insert into public.studio_upscale_source_jobs(user_id,project_id,asset_id,object_path,bytes) values(p_user,p_project,p_asset,a.object_path,a.byte_size) returning * into j;
 return jsonb_build_object('state',j.state,'id',j.id);
end $function$;
revoke all on function public.studio_upscale_source_request(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.studio_upscale_source_request(uuid,uuid,uuid) to service_role;
commit;
