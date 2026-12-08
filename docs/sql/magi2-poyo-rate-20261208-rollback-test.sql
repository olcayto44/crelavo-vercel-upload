begin;
-- Keep the approved 0.32 USD reservation ceiling; actual PoYo charge is now 0.28 USD or the historical 0.32 USD.
alter table public.studio_video_live_usage drop constraint studio_video_live_usage_credits_amount_check, add constraint studio_video_live_usage_credits_amount_check check(credits_amount between 56 and 480);
alter table public.studio_video_live_cost_proofs drop constraint studio_video_live_cost_proofs_provider_credits_check, add constraint studio_video_live_cost_proofs_provider_credits_check check(provider_credits between 56 and 480);
CREATE OR REPLACE FUNCTION public.studio_video_live_record_usage(p_user uuid, p_id uuid, p_task text, p_credits integer, p_sha text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.studio_video_live_reservations%rowtype; u public.studio_video_live_usage%rowtype;
begin
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found or (p_credits is null or p_credits not in (r.duration*14,r.duration*16)) or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or not exists(select 1 from public.studio_video_live_attempts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='finished_review' and a.reported_credits=p_credits) then raise exception 'studio_video_usage_unverified';end if;
 select * into u from public.studio_video_live_usage where reservation_id=p_id;
 if found then
 if (u.task_id,u.credits_amount,u.receipt_sha256) is distinct from (p_task,p_credits,p_sha) then raise exception 'studio_video_usage_conflict';end if;
 else
 insert into public.studio_video_live_usage(reservation_id,task_id,provider,model,credits_amount,unit_micro_usd,receipt_sha256,rate_reference) values(p_id,p_task,'poyo','magi-2',p_credits,5000,p_sha,'https://poyo.ai/hub/magi-2-api-pricing') returning * into u;
 end if;
 return jsonb_build_object('state','usage_recorded','providerCredits',u.credits_amount,'usageMicroUSD',u.actual_usage_micro_usd,'invoiceVerified',false);
end $function$;
CREATE OR REPLACE FUNCTION public.studio_video_live_settle(p_user uuid, p_id uuid, p_task text, p_sha text, p_actual bigint, p_evidence text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.studio_video_live_reservations%rowtype;w public.credit_balances%rowtype;proof public.studio_video_live_cost_proofs%rowtype;n int;rr int;cc int;bb int;tt int;k int;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-live:'||p_user::text,0));
 select * into r from public.studio_video_live_reservations where id=p_id and user_id=p_user for update;
 if not found then raise exception 'studio_video_reservation_unverified';end if;
 if not exists(select 1 from public.studio_video_live_artifacts a where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.sha256=p_sha) then raise exception 'studio_video_artifact_unverified';end if;
 if r.state='settled' then
 select * into proof from public.studio_video_live_cost_proofs where reservation_id=p_id;
 if not found or (proof.task_id,proof.actual_micro_usd,proof.evidence_ref) is distinct from (p_task,p_actual,p_evidence) then raise exception 'studio_video_settlement_conflict';end if;
 return jsonb_build_object('state','settled','idempotent',true);end if;
 if not exists(select 1 from public.studio_video_live_artifacts a join storage.objects o on o.bucket_id='studio-video-live-private' and o.name=a.object_path join storage.buckets b on b.id=o.bucket_id and b.public=false where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.sha256=p_sha and o.metadata->>'size'=a.byte_length::text and o.metadata->>'mimetype'='video/mp4') then raise exception 'studio_video_private_object_missing';end if;
 if r.state<>'reserved' or p_actual is null or p_actual<=0 or p_evidence is null or not exists(select 1 from public.studio_video_live_attempts a join public.studio_video_live_releases l on l.reservation_id=a.reservation_id and l.request_hash=a.request_hash and l.user_id=a.user_id where a.reservation_id=p_id and a.user_id=p_user and a.task_id=p_task and a.state='finished_review' and a.reported_credits in (r.duration*14,r.duration*16) and p_actual=a.reported_credits*5000 and p_actual<=l.max_micro_usd and p_actual<=r.estimated_micro_usd) then raise exception 'studio_video_cost_review_required';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<r.credits or w.balance<w.reserved or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or r.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at) or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
 update public.studio_video_live_reservations set state='reconcile_required',updated_at=now() where id=p_id;return jsonb_build_object('state','reconcile_required');end if;
 n:=r.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'studio_video_wallet_unverified';end if;
 insert into public.studio_video_live_cost_proofs(reservation_id,task_id,actual_micro_usd,evidence_ref,source,provider_credits,receipt_sha256)
 select p_id,p_task,p_actual,p_evidence,'provider_reported_credits',u.credits_amount,u.receipt_sha256 from public.studio_video_live_usage u where u.reservation_id=p_id and u.task_id=p_task and u.actual_usage_micro_usd=p_actual and p_evidence='poyo-status:'||u.receipt_sha256;
 if not found then raise exception 'studio_video_usage_proof_required';end if;
 update public.credit_balances set balance=balance-r.credits,reserved=reserved-r.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',r.credits,'studio-video-live:'||p_id::text);
 update public.studio_video_live_reservations set state='settled',updated_at=now() where id=p_id;
 return jsonb_build_object('state','settled','idempotent',false,'credits',r.credits);
end $function$;
revoke all on function public.studio_video_live_record_usage(uuid,uuid,text,integer,text),public.studio_video_live_settle(uuid,uuid,text,text,bigint,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_record_usage(uuid,uuid,text,integer,text),public.studio_video_live_settle(uuid,uuid,text,text,bigint,text) to service_role;
do $t$ declare j public.studio_video_live_reservations%rowtype;w public.credit_balances%rowtype;task text;sha text;artifact text;res jsonb;blocked boolean:=false;begin
 select * into j from public.studio_video_live_reservations where state='settled' and tariff_version='magi2-customer-v1' and duration=4 and exists(select 1 from auth.users u where u.id=user_id and u.raw_app_meta_data->>'crelavo_fixture'='magi2-two-customer-v1') order by id limit 1;
 if not found then raise exception 'isolated_fixture_required';end if;
 select * into w from public.credit_balances where user_id=j.user_id;
 select task_id,sha256 into task,artifact from public.studio_video_live_artifacts where reservation_id=j.id;
 select receipt_sha256 into sha from public.studio_video_live_usage where reservation_id=j.id;
 res:=public.studio_video_live_settle(j.user_id,j.id,task,artifact,320000,'poyo-status:'||sha);if res->>'idempotent'<>'true' then raise exception 'historical_replay';end if;
 delete from public.studio_video_live_cost_proofs where reservation_id=j.id;
 delete from public.studio_video_live_usage where reservation_id=j.id;
 update public.studio_video_live_reservations set state='reserved' where id=j.id;
 update public.studio_video_live_attempts set reported_credits=56 where reservation_id=j.id;
 update public.credit_balances set balance=balance+600,reserved=reserved+600,bonus_credits=bonus_credits+600 where user_id=j.user_id;
 begin perform public.studio_video_live_record_usage(j.user_id,j.id,task,55,repeat('b',64));exception when others then if sqlerrm='studio_video_usage_unverified' then blocked:=true;else raise;end if;end;
 if not blocked then raise exception 'wrong_usage_accepted';end if;
 res:=public.studio_video_live_record_usage(j.user_id,j.id,task,56,repeat('b',64));if (res->>'usageMicroUSD')::int<>280000 then raise exception 'new_rate';end if;
 blocked:=false;begin perform public.studio_video_live_settle(j.user_id,j.id,task,artifact,320000,'poyo-status:'||repeat('b',64));exception when others then if sqlerrm='studio_video_cost_review_required' then blocked:=true;else raise;end if;end;
 if not blocked then raise exception 'incorrect_charge_accepted';end if;
 res:=public.studio_video_live_settle(j.user_id,j.id,task,artifact,280000,'poyo-status:'||repeat('b',64));if res->>'state'<>'settled' then raise exception 'settle_failed';end if;
 res:=public.studio_video_live_settle(j.user_id,j.id,task,artifact,280000,'poyo-status:'||repeat('b',64));if res->>'idempotent'<>'true' then raise exception 'duplicate_settlement';end if;
 if not exists(select 1 from public.credit_balances where user_id=j.user_id and balance=w.balance and reserved=w.reserved) or not exists(select 1 from public.studio_video_live_cost_proofs where reservation_id=j.id and provider_credits=56 and actual_micro_usd=280000) then raise exception 'wallet_or_proof';end if;
end $t$;
select 'PASS historical 64 and new 56 credit receipt, exact cost, incorrect cost denial, one debit and idempotent replay' result;
rollback;