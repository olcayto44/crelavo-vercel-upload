-- Reviewed role fix. Before applying in production close both customer admissions
-- and finish/reconcile all in-flight work. This migration does not open either lane.
begin;
do $guard$
declare n integer;
begin
 select count(*) into n from pg_proc p join pg_namespace s on s.oid=p.pronamespace
 where s.nspname='public' and p.oid in
 ('public.studio_runway_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint)'::regprocedure,'public.studio_wan_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint)'::regprocedure)
 and pg_get_userbyid(p.proowner)='postgres' and p.proconfig=array['search_path=""']::text[]
 and not has_function_privilege('anon',p.oid,'EXECUTE')
 and not has_function_privilege('authenticated',p.oid,'EXECUTE')
 and has_function_privilege('service_role',p.oid,'EXECUTE');
 if n<>2 then raise exception 'customer_transition_role_scope_review';end if;
 if exists(select 1 from public.studio_wan_customer_policy where enabled)
 or exists(select 1 from public.studio_runway_customer_policy where enabled)
 or exists(select 1 from public.studio_wan_customer_jobs where state in ('reserved','claimed','submitted','reconcile_required'))
 or exists(select 1 from public.studio_runway_customer_jobs where state in ('reserved','claimed','submitted','reconcile_required'))
 then raise exception 'customer_admissions_must_be_closed';end if;
end $guard$;
alter function public.studio_wan_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) security definer;
revoke all on function public.studio_wan_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) from public,anon,authenticated;
grant execute on function public.studio_wan_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) to service_role;
alter function public.studio_runway_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) security definer;
revoke all on function public.studio_runway_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) from public,anon,authenticated;
grant execute on function public.studio_runway_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint) to service_role;
commit;
