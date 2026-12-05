-- Run after migration inside one explicit transaction on isolated DB, then rollback. Never execute against customer wallets.

do $test$
declare u uuid; j uuid:=gen_random_uuid(); tok uuid:=gen_random_uuid(); a text:=encode(convert_to('synthetic stage proof only','UTF8'),'base64'); h text:=encode(sha256(decode(a,'base64')),'hex'); r jsonb; result jsonb;
begin
 select user_id into u from public.credit_balances order by user_id limit 1;
 if u is null then raise exception 'no_isolated_fixture_wallet';end if;
 update public.credit_balances set balance=100,reserved=10,rolled_over_credits=0,current_subscription_credits=100,bonus_credits=0,topup_credits=0,billing_cycle_ends_at=null,topup_expires_at=null,last_rollover_at=null where user_id=u;
 insert into public.studio_stage_jobs(id,user_id,category,title,plan_hash,tariff_version,state,total_credits,spent_credits,auto_resume) values(j,u,'image','Rollback-only cost verification',repeat('a',64),'rollback-fixture-v1','running',10,0,false);
 insert into public.studio_stage_steps(job_id,ordinal,operation,input,credits,state,claim_token,credit_period,claimed_at) values(j,0,'image_generate','{}',10,'claimed',tok,jsonb_build_object('billing',null,'topup',null,'rollover',null),now());
 r:=jsonb_build_object('provider','stability','model','core','providerRequestId','rollback_fixture_123','sha256',h,'deliverySha256',h,'tariffVersion','rollback-fixture-v1','costState','pending_reconciliation');
 insert into public.studio_stage_cost_tariffs(version,operation,provider,model,credits,max_micro_usd) values('rollback-fixture-v1','image_generate','stability','core',10,10000);
 result:=public.studio_stage_finish(u,j,0,tok,'ready',r,a,null);
 if result->>'state'<>'reconcile_required' or result->>'code'<>'provider_cost_evidence_required' then raise exception 'missing_cost_not_held';end if;
 if not exists(select 1 from public.credit_balances where user_id=u and balance=100 and reserved=10) then raise exception 'premature_debit';end if;
 if public.studio_stage_reconcile_verified(u,j,0)->>'state'<>'cost_evidence_required' then raise exception 'missing_cost_not_denied';end if;
 if public.studio_stage_reconcile_verified(gen_random_uuid(),j,0)->>'state'<>'denied' then raise exception 'wrong_owner_not_denied';end if;
 insert into public.studio_stage_verified_costs(job_id,ordinal,user_id,claim_token,plan_hash,provider,model,provider_request_id,artifact_sha256,evidence_ref,evidence_sha256,source,actual_micro_usd)
 values(j,0,u,tok,repeat('a',64),'stability','core','rollback_fixture_123',h,'rollback-fixture-invoice',repeat('b',64),'reviewed_provider_invoice',10001);
 if public.studio_stage_reconcile_next()->>'state'<>'idle' then raise exception 'over_budget_cost_not_held';end if;
 if not exists(select 1 from public.credit_balances where user_id=u and balance=100 and reserved=10) then raise exception 'over_budget_debit';end if;
 delete from public.studio_stage_verified_costs where job_id=j and ordinal=0;
 insert into public.studio_stage_verified_costs(job_id,ordinal,user_id,claim_token,plan_hash,provider,model,provider_request_id,artifact_sha256,evidence_ref,evidence_sha256,source,actual_micro_usd)
 values(j,0,u,tok,repeat('a',64),'stability','core','rollback_fixture_123',h,'rollback-fixture-invoice',repeat('b',64),'reviewed_provider_invoice',8000);
 result:=public.studio_stage_reconcile_next();
 if result->>'state'<>'ready' or result->>'processed'<>'1' then raise exception 'verified_settlement_failed';end if;
 if not exists(select 1 from public.credit_balances where user_id=u and balance=90 and reserved=0 and current_subscription_credits=90) then raise exception 'verified_wallet_wrong';end if;
 if public.studio_stage_reconcile_verified(u,j,0)->>'idempotent'<>'true' then raise exception 'replay_not_idempotent';end if;
 if public.studio_stage_reconcile_next()->>'state'<>'idle' then raise exception 'duplicate_queue_settlement';end if;
 if (select count(*) from public.credit_events where user_id=u and type='spend' and note='studio-stage:'||j::text||':0')<>1 then raise exception 'duplicate_credit_charge';end if;
 if has_table_privilege('anon','public.studio_stage_verified_costs','select') or has_table_privilege('authenticated','public.studio_stage_verified_costs','insert') or has_table_privilege('service_role','public.studio_stage_verified_costs','update') or has_function_privilege('authenticated','public.studio_stage_reconcile_next()','execute') then raise exception 'permission_failure';end if;
end $test$;
