-- Rollback-only isolated accounting smoke. Never execute against production.
begin;
do $$
declare f public.studio_video_edit_proofs%rowtype; src public.studio_assets%rowtype; op text; model text; tar uuid; rid uuid; task text; h text:=repeat('a',64); q text:=repeat('b',64); w public.credit_balances%rowtype; result jsonb; cost bigint; credits integer; secs integer; units integer;
begin
 select * into f from public.studio_video_edit_proofs where asset_id='e7448728-560d-4485-8054-f01b55c174e2';
 if not found or not exists(select 1 from auth.users u where u.id=f.user_id and u.email like '%@example.com' and u.raw_app_meta_data ? 'crelavo_fixture') then raise exception 'isolated fixture only';end if;
 select * into src from public.studio_assets where id=f.asset_id and user_id=f.user_id;
 if not found or exists(select 1 from public.studio_video_edit_reservations where user_id=f.user_id and state in ('reserved','reconcile_required')) then raise exception 'fixture scope';end if;
 update public.studio_video_edit_proofs set verified_at=now() where asset_id=f.asset_id;
 insert into public.studio_upscale_source_jobs(user_id,project_id,asset_id,object_path,bytes,state,finished_at) values(f.user_id,f.project_id,f.asset_id,src.object_path,f.bytes,'verified',now());
 update public.credit_balances set balance=1000,reserved=0,rolled_over_credits=0,current_subscription_credits=0,topup_credits=0,bonus_credits=1000,billing_cycle_ends_at=null,topup_expires_at=null where user_id=f.user_id;
 foreach op in array array['enhance','background','object','subtitles'] loop
  tar:=gen_random_uuid();rid:=gen_random_uuid();task:=gen_random_uuid()::text;
  model:=case op when 'enhance' then 'topaz/upscale/video/precision' when 'background' then 'bria/video/background-removal/v3' when 'object' then 'bria/video/erase/prompt' else 'fal-ai/elevenlabs/speech-to-text/scribe-v2' end;
  secs:=ceil(f.duration_ms::numeric/1000);units:=case when op in ('background','object') then secs else 1 end;cost:=units*1000;credits:=units*10;
  insert into public.studio_video_edit_tariffs(id,version,operation,model,target,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled,evidence) values(tar,'rollback-only-special-test',op,model,case when op='enhance' then '1080p' else null end,1000,10,1,5,true,'isolated synthetic rollback test only');
  insert into public.studio_special_edit_terms(tariff_id,billing_basis,cost_per_unit_micro_usd,credits_per_unit,max_duration_ms,max_pixels,max_edge,account_rate_evidence,commercial_evidence,provider_acceptance_evidence,net_credit_floor_micro_usd,overhead_per_job_micro_usd,margin_bps,approved) values(tar,case when op in ('background','object') then 'rounded_seconds' else 'bounded_job' end,1000,10,4999,921600,1280,h,h,h,1000,1000,2000,true);
  result:=public.studio_special_customer_enqueue(f.user_id,rid,f.project_id,f.asset_id,f.sha256,q,tar,'rollback-only-special-test',op,case when op='object' then 'red square' else null end,credits,cost,h);
  if result->>'state'<>'reserved' then raise exception 'reserve %',op;end if;
  result:=public.studio_special_customer_enqueue(f.user_id,rid,f.project_id,f.asset_id,f.sha256,q,tar,'rollback-only-special-test',op,case when op='object' then 'red square' else null end,credits,cost,h);
  if result->>'idempotent'<>'true' then raise exception 'replay %',op;end if;
  if (select reserved from public.credit_balances where user_id=f.user_id)<>credits then raise exception 'hold duplicate';end if;
  if op='enhance' then
   result:=public.studio_special_customer_cancel(f.user_id,rid);
   if result->>'state'<>'cancelled' then raise exception 'cancel';end if;
  else
   update public.studio_special_edit_terms set margin_bps=2001 where tariff_id=tar;
   if public.studio_special_customer_claim(f.user_id,rid,h,f.sha256) then raise exception 'changed terms accepted';end if;
   update public.studio_special_edit_terms set margin_bps=2000 where tariff_id=tar;
   if not public.studio_special_customer_claim(f.user_id,rid,h,f.sha256) or public.studio_special_customer_claim(f.user_id,rid,h,f.sha256) then raise exception 'claim idempotency';end if;
   if not public.studio_special_customer_observe(f.user_id,rid,h,'submitted',task) or public.studio_special_customer_observe(f.user_id,rid,h,'processing',gen_random_uuid()::text) then raise exception 'original task';end if;
   result:=public.studio_special_customer_cancel(f.user_id,rid);
   if result->>'state'<>'provider_review' then raise exception 'unsafe cancellation';end if;
   if op='object' then
    if not public.studio_special_customer_observe(f.user_id,rid,h,'completed_review',task) then raise exception 'observe object';end if;
    if not public.studio_special_customer_record(f.user_id,rid,task,cost,'fal-billing-event:'||h,null,jsonb_build_object('sha256',h,'reason','audio_lost')) then raise exception 'charged rejection record';end if;
   else
    if not public.studio_special_customer_observe(f.user_id,rid,h,'failed_review',task) then raise exception 'observe failure';end if;
    if public.studio_special_customer_record(f.user_id,rid,gen_random_uuid()::text,0,'fal-billing-event:'||h,null,null) then raise exception 'wrong task recorded';end if;
    if not public.studio_special_customer_record(f.user_id,rid,task,0,'fal-billing-event:'||h,null,null) then raise exception 'confirmed failure record';end if;
   end if;
   result:=public.studio_special_customer_finish(f.user_id,rid,task);
   if result->>'state'<>'refunded' then raise exception 'refund';end if;
   result:=public.studio_special_customer_finish(f.user_id,rid,task);
   if result->>'idempotent'<>'true' then raise exception 'refund replay';end if;
  end if;
  select * into w from public.credit_balances where user_id=f.user_id;
  if w.balance<>1000 or w.reserved<>0 or w.bonus_credits<>1000 then raise exception 'wallet changed %',op;end if;
 end loop;
end $$;
select 'PASS: four synthetic reserve/replay/cancel/claim/refund paths; rollback follows' as acceptance;
rollback;