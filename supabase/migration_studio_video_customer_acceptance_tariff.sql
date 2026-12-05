-- Acceptance tariff only. This copies the already proven four-second owner-pilot ceiling, not a public commercial offer.
insert into public.studio_video_live_tariffs(version,pack_id,credits,max_micro_usd,evidence_ref,enabled)
select 'magi2-customer-v1',pack_id,credits,max_micro_usd,'customer acceptance candidate; four-second owner-pilot ceiling',false
from public.studio_video_live_tariffs
where version='magi2-owner-pilot-v1' and pack_id='controlled_1080p_video_test' and credits=600 and max_micro_usd=320000 and enabled
on conflict(version) do nothing;
do $$ begin
 if not exists(select 1 from public.studio_video_live_tariffs where version='magi2-customer-v1' and pack_id='controlled_1080p_video_test' and credits=600 and max_micro_usd=320000 and not enabled) then raise exception 'customer acceptance tariff unverified'; end if;
 if exists(select 1 from public.studio_video_customer_policy where enabled) then raise exception 'customer policy must remain closed';end if;
end $$;
