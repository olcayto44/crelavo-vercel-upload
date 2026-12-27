-- TEST DB ONLY. Every synthetic payment, tariff, reservation and receipt rolls back.
begin;
do $$
declare u uuid;other uuid;c record;b uuid;pay text;mem text;ch text;j uuid;h text:=repeat('a',64);s timestamptz:=now();ending timestamptz;before_wallet jsonb;after_wallet jsonb;i integer:=0;w jsonb;
begin
 select id into u from public.profiles limit 1;select id into other from public.profiles where id<>u limit 1;
 if u is null or other is null then raise exception 'fixture_missing';end if;
 select to_jsonb(x) into before_wallet from public.credit_balances x where user_id=u;
 for c in select * from public.space_billing_catalog order by plan_id loop
  i:=i+1;b:=gen_random_uuid();pay:='pay_isolated_fixture_'||i;mem:='mem_isolated_fixture_'||i;ch:='ch_isolated_fixture_'||i;ending:=s+c.term_days*interval '24 hours';
  begin
   if not public.space_billing_claim_checkout(u,b,c.plan_id) then raise exception 'claim_failed';end if;
   if public.space_billing_claim_checkout(u,gen_random_uuid(),c.plan_id) then raise exception 'duplicate_checkout';end if;
   update public.space_billing_bindings set checkout_id=ch where id=b;
   begin perform public.space_billing_register_paid(other,b,ch,pay,mem,c.plan_id,c.subtotal_cents,c.subtotal_cents,s,ending,s,false);raise exception 'wrong_user_accepted';exception when others then if sqlerrm<>'binding_mismatch' then raise;end if;end;
   begin perform public.space_billing_register_paid(u,b,ch,pay,mem,c.plan_id,c.subtotal_cents-1,c.subtotal_cents,s,ending,s,false);raise exception 'wrong_price_accepted';exception when others then if sqlerrm<>'plan_price_or_period_mismatch' then raise;end if;end;
   if public.space_billing_register_paid(u,b,ch,pay,mem,c.plan_id,c.subtotal_cents,c.subtotal_cents,s,ending,s,false)<>'registered' then raise exception 'registration_failed';end if;
   if public.space_billing_register_paid(u,b,ch,pay,mem,c.plan_id,c.subtotal_cents,c.subtotal_cents,s,ending,s,false)<>'already_registered' then raise exception 'duplicate_failed';end if;
   if (select count(*) from public.space_billing_grants where payment_id=pay)<>c.installments or (select sum(credits) from public.space_billing_grants where payment_id=pay)<>c.monthly_credits*c.installments or (select max(available_at) from public.space_billing_grants where payment_id=pay)<>s+(c.installments-1)*interval '720 hours' then raise exception 'credit_schedule';end if;
   if (public.space_billing_balance(u)->>'available')::integer<>c.monthly_credits then raise exception 'early_or_missing_credit';end if;
   insert into public.space_design_tariffs(action,credits,enabled) values('generate',100,true) on conflict(action) do update set credits=100,enabled=true;
   j:=gen_random_uuid();
   w:=public.space_design_wallet_transition(u,j,'reserve',h,'generate');if (w->>'credits')::integer<>100 then raise exception 'reserve_result';end if;
   if (public.space_billing_balance(u)->>'available')::integer<>c.monthly_credits-100 then raise exception 'reserve_balance';end if;
   perform public.space_design_wallet_transition(u,j,'reserve',h,'generate');
   if (public.space_billing_balance(u)->>'reserved')::integer<>100 then raise exception 'duplicate_reserve';end if;
   begin perform public.space_design_wallet_transition(other,j,'refund',h);raise exception 'wrong_owner_accepted';exception when others then if sqlerrm<>'job_conflict' then raise;end if;end;
   perform public.space_design_wallet_transition(u,j,'refund',h);perform public.space_design_wallet_transition(u,j,'refund',h);
   if (public.space_billing_balance(u)->>'available')::integer<>c.monthly_credits then raise exception 'refund';end if;
   j:=gen_random_uuid();perform public.space_design_wallet_transition(u,j,'reserve',h,'generate');perform public.space_design_wallet_transition(u,j,'claim',h);
   begin perform public.space_design_wallet_transition(u,j,'capture',h,null,h);raise exception 'unapproved_capture';exception when others then if sqlerrm<>'capture_denied' then raise;end if;end;
   perform public.space_design_wallet_transition(u,j,'reconcile',h);
   insert into public.space_design_failure_evidence(job_id,receipt_hash,outcome,verified_at) values(j,h,'confirmed_failed',now());
   perform public.space_design_release_failed(u,j,h);
   if (public.space_billing_balance(u)->>'available')::integer<>c.monthly_credits then raise exception 'verified_failure_refund';end if;
   -- Synthetic private artifact metadata only, no actual object or user delivery.
   j:=gen_random_uuid();perform public.space_design_wallet_transition(u,j,'reserve',h,'generate');perform public.space_design_wallet_transition(u,j,'claim',h);
   update public.space_design_jobs set quality_approved=true where id=j;
   insert into public.space_design_quality_evidence(job_id,artifact_sha,original_sha,design_sha,reviewed_at) values(j,h,h,h,now());
   begin perform public.space_design_wallet_transition(u,j,'capture',h,null,h);raise exception 'missing_artifact_accepted';exception when others then if sqlerrm<>'private_artifact_missing' then raise;end if;end;
   insert into storage.objects(bucket_id,name) values('studio-final-private','space-design/'||u::text||'/'||j::text||'/'||h);
   perform public.space_design_wallet_transition(u,j,'capture',h,null,h);perform public.space_design_wallet_transition(u,j,'capture',h,null,h);
   w:=public.space_billing_balance(u);if (w->>'available')::integer<>c.monthly_credits-100 or (w->>'captured')::integer<>100 or (w->>'reserved')::integer<>0 then raise exception 'capture';end if;
   perform public.space_billing_hold('fixture_deactivation_'||i,'membership.deactivated',null,mem);
   if (public.space_billing_balance(u)->>'available')::integer<>0 then raise exception 'hold';end if;
   if public.space_billing_register_paid(u,b,ch,pay,mem,c.plan_id,c.subtotal_cents,c.subtotal_cents,s,ending,s,false)<>'held' then raise exception 'held_replay';end if;
   select to_jsonb(x) into after_wallet from public.credit_balances x where user_id=u;
   if after_wallet is distinct from before_wallet then raise exception 'studio_wallet_changed';end if;
   raise exception 'fixture_rollback';
  exception when others then if sqlerrm<>'fixture_rollback' then raise;end if;end;
 end loop;
 if i<>6 then raise exception 'catalog_incomplete';end if;
end$$;
do $$
declare u uuid;b uuid:=gen_random_uuid();p text:='plan_PAr3Yz7nATKEt';m text:='mem_fixture_renewal';ch text:='ch_fixture_renewal';s timestamptz:=now()-interval '1 day';prior timestamptz:=s-interval '720 hours';
begin
 select id into u from public.profiles limit 1;
 insert into public.space_billing_bindings(id,user_id,plan_id,checkout_id,membership_id,created_at,expires_at) values(b,u,p,ch,m,prior-interval '1 minute',prior+interval '30 minutes');
 insert into public.space_billing_terms(payment_id,binding_id,membership_id,user_id,plan_id,subtotal_cents,total_cents,paid_at,starts_at,ends_at) values('pay_fixture_prior',b,m,u,p,1900,1900,prior,prior,s);
 insert into public.space_billing_grants(payment_id,installment,available_at,credits) values('pay_fixture_prior',1,prior,1500);
 perform public.space_billing_hold('fixture_failed_renewal','payment.failed','pay_fixture_failed',m);
 if public.space_billing_register_paid(u,b,null,'pay_fixture_renewed',m,p,1900,1900,s,s+interval '720 hours',s,true)<>'registered' then raise exception 'renewal_failed';end if;
 if (public.space_billing_balance(u)->>'available')::int<>1500 then raise exception 'renewal_not_isolated';end if;
 perform public.space_billing_hold('fixture_refund','refund.created','pay_fixture_renewed',m);
 if (public.space_billing_balance(u)->>'available')::int<>0 then raise exception 'refund_not_held';end if;
 if public.space_billing_hold('fixture_refund','refund.created','pay_fixture_renewed',m)<>0 then raise exception 'replayed_adverse';end if;
end$$;
select 'PASS monthly renewal; failed payment does not revoke prior paid term, refund hold; no rollover between terms' as renewal_result;
select 'PASS six plans; binding, idempotency, monthly grant, reserve, refunded failure, quality+artifact capture, hold, unchanged Studio wallet' as result;
rollback;
