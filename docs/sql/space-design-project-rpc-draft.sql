begin;
create or replace function public.space_design_create_project(p_user uuid,p_title text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.space_design_projects%rowtype;
begin
 if p_user is null or p_title is null or length(btrim(p_title)) not between 1 and 120 or p_title ~ '[[:cntrl:]]' then raise exception 'invalid_project';end if;
 if not exists(select 1 from public.profiles where id=p_user) then raise exception 'owner_missing';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-project:'||p_user::text,0));
 if (select count(*) from public.space_design_projects where user_id=p_user)>=100 then raise exception 'project_limit';end if;
 insert into public.space_design_projects(user_id,title) values(p_user,btrim(p_title)) returning * into j;
 return jsonb_build_object('id',j.id,'title',j.title,'created_at',j.created_at,'updated_at',j.updated_at);
end $$;
revoke all on function public.space_design_create_project(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.space_design_create_project(uuid,text) to service_role;
commit;
