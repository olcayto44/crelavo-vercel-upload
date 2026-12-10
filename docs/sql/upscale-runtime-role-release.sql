-- Runtime-only privileges. No tariff activation or provider submission.
begin;
do $guard$ begin
 if exists(select 1 from public.studio_video_edit_tariffs where enabled) or exists(select 1 from public.studio_video_edit_reservations where state in ('reserved','reconcile_required')) then raise exception 'edit_release_requires_closed_queue';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('studio_upscale_customer_enqueue','studio_video_edit_live_reserve','studio_video_edit_live_cancel','studio_video_edit_live_claim','studio_video_edit_live_observe','studio_video_edit_live_finish') and pg_get_userbyid(p.proowner)='postgres' and p.proconfig=array['search_path=""']::text[] and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>6 then raise exception 'edit_function_scope_review';end if;
end $guard$;
alter function public.studio_upscale_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,integer,bigint,text) security definer;
revoke all on function public.studio_upscale_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,integer,bigint,text) from public,anon,authenticated;
grant execute on function public.studio_upscale_customer_enqueue(uuid,uuid,uuid,uuid,text,text,uuid,text,text,integer,bigint,text) to service_role;
alter function public.studio_video_edit_live_cancel(uuid,uuid) security definer;
revoke all on function public.studio_video_edit_live_cancel(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_video_edit_live_cancel(uuid,uuid) to service_role;
alter function public.studio_video_edit_live_claim(uuid,uuid,text,text) security definer;
revoke all on function public.studio_video_edit_live_claim(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.studio_video_edit_live_claim(uuid,uuid,text,text) to service_role;
alter function public.studio_video_edit_live_observe(uuid,uuid,text,text,text) security definer;
revoke all on function public.studio_video_edit_live_observe(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_video_edit_live_observe(uuid,uuid,text,text,text) to service_role;
alter function public.studio_video_edit_live_finish(uuid,uuid,text) security definer;
revoke all on function public.studio_video_edit_live_finish(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.studio_video_edit_live_finish(uuid,uuid,text) to service_role;
-- The internal reserve function is called only by the guarded enqueue.
revoke execute on function public.studio_video_edit_live_reserve(uuid,uuid,uuid,uuid,text,text,uuid,text,text,text,integer,bigint) from public,anon,authenticated,service_role;
-- Existing worker inserts only immutable receipts and verified output proof.
grant insert on public.studio_video_edit_artifacts,public.studio_video_edit_cost_receipts to service_role;
commit;
