-- Release only the three reviewed Upscale tariffs, preserving all other closed tariffs.
begin;
select pg_advisory_xact_lock(hashtextextended('studio-upscale-global-budget-v1',0));
do $release$ begin
 if exists(select 1 from public.studio_video_edit_reservations where state in ('reserved','reconcile_required')) or exists(select 1 from public.studio_video_edit_tariffs where enabled) then raise exception 'closed_queue_required';end if;
 if (select count(*) from public.studio_video_edit_tariffs where operation='upscale' and model='fal-ai/bytedance-upscaler/upscale/video' and max_seconds=5 and min_billable_seconds=1 and (version,target,credits_per_second,micro_usd_per_second) in (('draft-upscale-1080p-v1','1080p',10,7200),('draft-upscale-2k-v1','2k',20,14400),('draft-upscale-4k-v1','4k',40,28800)))<>3 then raise exception 'tariff_terms_review';end if;
 if (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('studio_upscale_customer_enqueue','studio_video_edit_live_claim','studio_video_edit_live_observe','studio_video_edit_live_finish','studio_video_edit_live_cancel') and p.prosecdef and has_function_privilege('service_role',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('authenticated',p.oid,'EXECUTE'))<>5 then raise exception 'runtime_role_required';end if;
end $release$;
alter table public.studio_video_edit_tariffs drop constraint studio_video_edit_tariff_release_gate;
alter table public.studio_video_edit_tariffs add constraint studio_video_edit_tariff_release_gate check (not enabled or (operation='upscale' and model='fal-ai/bytedance-upscaler/upscale/video' and max_seconds=5 and min_billable_seconds=1 and (version,target,credits_per_second,micro_usd_per_second) in (('draft-upscale-1080p-v1','1080p',10,7200),('draft-upscale-2k-v1','2k',20,14400),('draft-upscale-4k-v1','4k',40,28800))));
update public.studio_video_edit_tariffs set enabled=true where operation='upscale' and version in ('draft-upscale-1080p-v1','draft-upscale-2k-v1','draft-upscale-4k-v1');
commit;
