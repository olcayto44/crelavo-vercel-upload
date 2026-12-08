begin;
do $$
declare f public.studio_video_edit_proofs%rowtype; src public.studio_assets%rowtype; j public.studio_special_edit_attempts%rowtype; t uuid; h text:=repeat('a',64); q text:=repeat('b',64); cost bigint; credits integer; before_balance integer; out jsonb; artifact jsonb; decision boolean; reviewer text:=repeat('c',64);
begin
 select * into f from public.studio_video_edit_proofs where asset_id='e7448728-560d-4485-8054-f01b55c174e2';
 if not found or not exists(select 1 from auth.users u where u.id=f.user_id and u.email like '%@example.com' and u.raw_app_meta_data ? 'crelavo_fixture') then raise exception 'fixture owner only';end if;
 select * into src from public.studio_assets where id=f.asset_id and user_id=f.user_id;
 if not found or exists(select 1 from public.studio_video_edit_reservations where user_id=f.user_id and state in ('reserved','reconcile_required')) then raise exception 'fixture scope';end if;
 update public.studio_video_edit_proofs set verified_at=now() where asset_id=f.asset_id;
 insert into public.studio_upscale_source_jobs(user_id,project_id,asset_id,object_path,bytes,state,finished_at) values(f.user_id,f.project_id,f.asset_id,src.object_path,f.bytes,'verified',now());
 update public.credit_balances set balance=1000,reserved=0,rolled_over_credits=0,current_subscription_credits=0,topup_credits=0,bonus_credits=1000,billing_cycle_ends_at=null,topup_expires_at=null where user_id=f.user_id;
 for j in select * from public.studio_special_edit_attempts where id in ('47f77093-70aa-4e14-b491-8cc7539e43b5','54e7e91a-42bf-4b2f-bf38-9cbb1330c2a8') order by operation desc loop
  if j.user_id<>f.user_id or j.project_id<>f.project_id or j.asset_id<>f.asset_id or j.source_sha256<>f.sha256 or j.state<>'completed_review' or j.verified_cost_micro_usd<=0 then raise exception 'fixture receipt';end if;
  t:=gen_random_uuid();decision:=j.operation='enhance';
  credits:=case j.operation when 'enhance' then 200 else 300 end;
  cost:=case j.operation when 'enhance' then 100000 else 150000 end;
  insert into public.studio_video_edit_tariffs(id,version,operation,model,target,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled,evidence) values(t,'rollback-only-real-output',j.operation,case j.operation when 'enhance' then 'topaz/upscale/video/precision' else 'bria/video/background-removal/v3' end,case j.operation when 'enhance' then '1080p' else null end,case j.operation when 'enhance' then 100000 else 50000 end,case j.operation when 'enhance' then 200 else 100 end,1,5,true,'isolated transaction simulation only');
  insert into public.studio_special_edit_terms(tariff_id,billing_basis,cost_per_unit_micro_usd,credits_per_unit,max_duration_ms,max_pixels,max_edge,account_rate_evidence,commercial_evidence,provider_acceptance_evidence,net_credit_floor_micro_usd,overhead_per_job_micro_usd,margin_bps,approved) values(t,case j.operation when 'enhance' then 'bounded_job' else 'rounded_seconds' end,case j.operation when 'enhance' then 100000 else 50000 end,case j.operation when 'enhance' then 200 else 100 end,4999,921600,1280,h,h,h,1000,1000,2000,true);
  select balance into before_balance from public.credit_balances where user_id=f.user_id;
  out:=public.studio_special_customer_enqueue(f.user_id,j.id,f.project_id,f.asset_id,f.sha256,q,t,'rollback-only-real-output',j.operation,null,credits,cost,h);
  if out->>'state'<>'reserved' or not public.studio_special_customer_claim(f.user_id,j.id,h,f.sha256) or not public.studio_special_customer_observe(f.user_id,j.id,h,'submitted',j.provider_task_id::text) or not public.studio_special_customer_observe(f.user_id,j.id,h,'completed_review',j.provider_task_id::text) then raise exception 'queue path %',j.operation;end if;
  artifact:=jsonb_build_object('object_path',j.user_id::text||'/'||j.project_id::text||'/'||j.id::text||case j.operation when 'enhance' then '.mp4' else '.webm' end,'sha256',case j.operation when 'enhance' then '4393d9550b2cd43a3c5751b86801b6fe897d5890d71b115d42af40d53cc3621b' else '5f279031eff1af8a97268ebb09bd875ca178fbb0aba86f8b6a35f4343a8bd73a' end,'bytes',case j.operation when 'enhance' then 45720 else 25384 end,'width',640,'height',360,'duration_ms',case j.operation when 'enhance' then 2048 else 2007 end,'mime',case j.operation when 'enhance' then 'video/mp4' else 'video/webm' end,'audio_preserved',true,'alpha_samples',case j.operation when 'enhance' then 0 else 5 end,'alpha_mixed',case j.operation when 'enhance' then 0 else 5 end,'caption_count',0);
  if not public.studio_special_customer_record(f.user_id,j.id,j.provider_task_id::text,j.verified_cost_micro_usd,'fal-billing-event:'||j.billing_evidence_sha256,artifact,null) then raise exception 'candidate record %',j.operation;end if;
  if not public.studio_special_customer_record(f.user_id,j.id,j.provider_task_id::text,j.verified_cost_micro_usd,'fal-billing-event:'||j.billing_evidence_sha256,artifact,null) then raise exception 'candidate replay';end if;
  begin perform public.studio_special_customer_finish(f.user_id,j.id,j.provider_task_id::text);raise exception 'premature settle';exception when others then if sqlerrm<>'special_review_required' then raise;end if;end;
  out:=public.studio_special_customer_review(j.id,j.provider_task_id::text,artifact->>'sha256',decision,reviewer);
  if (out->>'state')<>(case when decision then 'settled' else 'refunded' end) then raise exception 'decision state %',out;end if;
  out:=public.studio_special_customer_review(j.id,j.provider_task_id::text,artifact->>'sha256',decision,reviewer);
  if out->>'idempotent'<>'true' then raise exception 'decision replay';end if;
  if (select balance from public.credit_balances where user_id=f.user_id)<>before_balance-(case when decision then credits else 0 end) or (select reserved from public.credit_balances where user_id=f.user_id)<>0 then raise exception 'wallet proof';end if;
 end loop;
end $$;
select 'PASS: real stored Enhance and Bria WebM, exact original receipts, simulated quality approval/decline, atomic charge/refund, no double charge; rollback follows' as acceptance;
rollback;