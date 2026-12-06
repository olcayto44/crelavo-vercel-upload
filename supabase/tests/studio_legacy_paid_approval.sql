begin;
do $test$
declare u uuid:=gen_random_uuid();j uuid;payload jsonb;r jsonb;w public.credit_balances%rowtype;
begin
 insert into auth.users(id,email) values(u,'paid-approval-'||u||'@example.invalid');
 insert into public.profiles(id,email) values(u,'paid-approval-'||u||'@example.invalid') on conflict(id) do nothing;
 insert into public.credit_balances(user_id,balance,reserved,topup_credits) values(u,1500,0,1500) on conflict(user_id) do update set balance=1500,reserved=0,topup_credits=1500,current_subscription_credits=0,rolled_over_credits=0,bonus_credits=0;
 payload:=jsonb_build_object('user_id',u,'production_type','campaign','package_id','campaign_product_ad_video','title','Approval fixture','prompt','Fixture','status','queued','generation_status','automation_queued','request_metadata',jsonb_build_object('requestFingerprint','paid-approval-fixture','atomicApprovalExtraCredits',800,'atomicApprovalPolicy','forged'),'input_json','{}'::jsonb,'materials_json','[]'::jsonb,'estimated_credits',300,'reserved_credits',300,'output_json','{}'::jsonb,'legal_acceptance_snapshot',jsonb_build_object('accepted',true));
 r:=public.studio_legacy_create(u,payload);if r->>'state' is distinct from 'created' or r#>>'{production,approval_status}' is distinct from 'waiting' or r#>'{production,request_metadata,atomicApprovalExtraCredits}' is not null then raise exception 'create';end if;j:=(r#>>'{production,id}')::uuid;
 if public.studio_legacy_claim_start(u,j)<>'review_required' then raise exception 'preapproval start';end if;
 r:=public.studio_legacy_approve(gen_random_uuid(),j,'Premium brand tone',800);if r->>'state' is distinct from 'not_found' then raise exception 'cross-owner';end if;
 r:=public.studio_legacy_approve(u,j,'Premium brand tone',0);if r->>'state' is distinct from 'terms_mismatch' then raise exception 'price tamper';end if;
 r:=public.studio_legacy_approve(u,j,'Premium brand tone',800);if r->>'state' is distinct from 'answered' or (r->>'extra_reserved')::int<>800 then raise exception 'approval failed %',r->>'state';end if;
 r:=public.studio_legacy_approve(u,j,'Premium brand tone',800);if r->>'state' is distinct from 'already_answered' then raise exception 'replay';end if;
 r:=public.studio_legacy_approve(u,j,'Aggressive TikTok sales angle',600);if r->>'state' is distinct from 'terms_mismatch' then raise exception 'changed selection';end if;
 r:=public.studio_legacy_create(u,payload);if r->>'state' is distinct from 'existing' then raise exception 'original create replay';end if;
 select * into w from public.credit_balances where user_id=u;if w.balance<>1500 or w.reserved<>1100 then raise exception 'wallet';end if;
 if (select count(*) from public.credit_events where user_id=u and type='reserve' and note='legacy-approval:'||j::text and amount=800)<>1 then raise exception 'event count';end if;
 r:=public.studio_legacy_cancel_unstarted(u,j);if r->>'state' is distinct from 'cancelled' or (r->>'cancellation_fee')::int<>550 or (r->>'refund_amount')::int<>550 then raise exception 'cancel total %',r->>'state';end if;
 select * into w from public.credit_balances where user_id=u;if w.balance<>950 or w.reserved<>0 or w.topup_credits<>950 then raise exception 'cancel wallet';end if;
 payload:=jsonb_set(payload,'{request_metadata,requestFingerprint}','"paid-approval-insufficient"');
 r:=public.studio_legacy_create(u,payload);j:=(r#>>'{production,id}')::uuid;
 r:=public.studio_legacy_approve(u,j,'Premium brand tone',800);if r->>'state' is distinct from 'insufficient' then raise exception 'insufficient';end if;
 r:=public.studio_legacy_approve(u,j,'Best-selling ad formula',0);if r->>'state' is distinct from 'answered' then raise exception 'free option';end if;
 if public.studio_legacy_claim_start(u,j)<>'claimed' or public.studio_legacy_claim_start(u,j)<>'already_started' then raise exception 'claim';end if;
 if has_function_privilege('anon','public.studio_legacy_approve(uuid,uuid,text,int)','EXECUTE') or has_function_privilege('authenticated','public.studio_legacy_approve(uuid,uuid,text,int)','EXECUTE') or not has_function_privilege('service_role','public.studio_legacy_approve(uuid,uuid,text,int)','EXECUTE') then raise exception 'permissions';end if;
end $test$;
select 'PASS paid approval, fixed pricing, replay, ownership, insufficient balance, cancellation, claim and rollback' as result;
rollback;