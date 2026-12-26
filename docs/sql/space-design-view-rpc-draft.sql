begin;
create or replace function public.space_design_register_view(p_user uuid,p_project uuid,p_label text,p_sha text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.space_design_views%rowtype; asset_path text;
begin
 if p_user is null or p_project is null or p_label is null or length(btrim(p_label)) not between 1 and 120 or p_label ~ '[[:cntrl:]]' or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' then raise exception 'invalid_view';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-view:'||p_project::text,0));
 if not exists(select 1 from public.space_design_projects where id=p_project and user_id=p_user) then raise exception 'project_not_found';end if;
 asset_path:='space-design-input/'||p_user::text||'/'||p_project::text||'/'||p_sha;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id where o.bucket_id='studio-final-private' and o.name=asset_path and b.public=false) then raise exception 'private_input_missing';end if;
 select * into v from public.space_design_views where project_id=p_project and user_id=p_user and original_sha=p_sha and label=btrim(p_label) limit 1;
 if not found then
 if (select count(*) from public.space_design_views where project_id=p_project)>=100 then raise exception 'view_limit';end if;
 insert into public.space_design_views(project_id,user_id,label,original_sha,original_path) values(p_project,p_user,btrim(p_label),p_sha,asset_path) returning * into v;
 update public.space_design_projects set updated_at=now() where id=p_project and user_id=p_user;
 end if;
 return jsonb_build_object('id',v.id,'label',v.label,'created_at',v.created_at);
end $$;
revoke all on function public.space_design_register_view(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.space_design_register_view(uuid,uuid,text,text) to service_role;
commit;
