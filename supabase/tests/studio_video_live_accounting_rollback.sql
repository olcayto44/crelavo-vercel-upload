-- Isolated DB only, execute in one explicit transaction with migration then rollback.

do $test$
declare u uuid; j uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); s jsonb; h text:=repeat('a',64); p text:=repeat('b',64); path text; denied boolean;
begin
 select user_id into u from public.credit_balances order by user_id limit 1;
 if u is null then raise exception 'isolated_wallet_missing';end if;
 update public.credit_balances set balance=1800,reserved=0,current_subscription_credits=1800,rolled_over_credits=0,topup_credits=0,bonus_credits=0,billing_cycle_ends_at=null,topup_expires_at=null,last_rollover_at=null where user_id=u;
 insert into public.studio_video_live_tariffs(version,pack_id,credits,max_micro_usd,evidence_ref,enabled) values('rollback-v1','controlled_1080p_video_test',600,320000,'rollback test approval',true);
 s:=public.studio_video_live_enqueue(u,j,h,'rollback-v1','controlled_1080p_video_test',4,'16:9','Synthetic video request',p);
 if s->>'queued'<>'true' or not exists(select 1 from public.credit_balances where user_id=u and balance=1800 and reserved=600) then raise exception 'reserve_failed';end if;
 if not public.studio_video_live_claim(u,j,h,p) or public.studio_video_live_claim(u,j,h,p) then raise exception 'claim_replay_failed';end if;
 perform public.studio_video_live_observe(u,j,p,'accepted','rollback_task_a',null);
 perform public.studio_video_live_observe(u,j,p,'finished_review','rollback_task_a',64);
 s:=public.studio_video_live_record_usage(u,j,'rollback_task_a',64,h);
 if s->>'usageMicroUSD'<>'320000' then raise exception 'metering_failed';end if;
 path:=public.studio_video_live_record(u,j,'rollback_task_a',h,1024,1920,1080,4,4);
 denied:=false;begin perform public.studio_video_live_settle(u,j,'rollback_task_a',h,320000,'poyo-status:'||h);exception when others then denied:=true;end;
 if not denied then raise exception 'missing_private_file_not_denied';end if;
 -- Synthetic storage catalog row only, inside the rollback transaction. This tests SQL accounting,
 -- not physical object storage or decoding. Real artifact readback is tested separately.
 insert into storage.objects(bucket_id,name,metadata) values('studio-video-live-private',path,jsonb_build_object('size',1024,'mimetype','video/mp4'));
 denied:=false;begin perform public.studio_video_live_settle(u,j,'rollback_task_a',h,320000,'unverified-receipt');exception when others then denied:=true;end;
 if not denied then raise exception 'wrong_usage_receipt_accepted';end if;
 s:=public.studio_video_live_settle(u,j,'rollback_task_a',h,320000,'poyo-status:'||h);
 if s->>'state'<>'settled' or not exists(select 1 from public.credit_balances where user_id=u and balance=1200 and reserved=0 and current_subscription_credits=1200) then raise exception 'settlement_failed';end if;
 if public.studio_video_live_settle(u,j,'rollback_task_a',h,320000,'poyo-status:'||h)->>'idempotent'<>'true' then raise exception 'settlement_replay_failed';end if;
 if (select count(*) from public.credit_events where user_id=u and type='spend' and note='studio-video-live:'||j::text)<>1 then raise exception 'double_charge';end if;
 s:=public.studio_video_live_enqueue(u,k,h,'rollback-v1','controlled_1080p_video_test',4,'16:9','Synthetic failed video',p);
 if not public.studio_video_live_claim(u,k,h,p) then raise exception 'claim_failed';end if;
 perform public.studio_video_live_observe(u,k,p,'accepted','rollback_task_b',null);
 perform public.studio_video_live_observe(u,k,p,'failed_review','rollback_task_b',0);
 s:=public.studio_video_live_release_failed(u,k,'rollback_task_b');
 if s->>'state'<>'cancelled' or not exists(select 1 from public.credit_balances where user_id=u and balance=1200 and reserved=0) then raise exception 'refund_failed';end if;
 if public.studio_video_live_release_failed(u,k,'rollback_task_b')->>'idempotent'<>'true' then raise exception 'refund_replay_failed';end if;
 s:=public.studio_video_live_enqueue(u,f,h,'rollback-v1','controlled_1080p_video_test',4,'16:9','Synthetic cancelled video',p);
 s:=public.studio_video_live_cancel(u,f);
 if s->>'state'<>'cancelled' or not exists(select 1 from public.credit_balances where user_id=u and balance=1200 and reserved=0) then raise exception 'cancel_failed';end if;
end $test$;
