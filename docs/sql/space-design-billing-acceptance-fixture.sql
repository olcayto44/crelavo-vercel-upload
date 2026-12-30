-- Test-only. Run only against crelavo-test project bwzxdxqgrgbsvndinmrv.
-- No provider calls; synthetic users, payments, and temporary tariff roll back in a subtransaction.
-- Requires the test-only cost-pilot receipt table as an additional guard.
do $fixture$
declare
 c public.space_billing_catalog%rowtype; u uuid; b uuid; j uuid; payment text; membership text; checkout text; renewal text;
 ts timestamptz:=now(); e timestamptz; result text; w jsonb; a jsonb; n integer:=0; h text:=repeat('a',64);
begin
 begin
  if to_regclass('public.space_design_cost_pilot_receipts') is null then raise exception 'test_project_only'; end if;
  if exists(select 1 from public.space_design_tariffs) then raise exception 'fixture_guard_existing_tariffs'; end if;
  insert into public.space_design_tariffs(action,credits,enabled) values('generate',1,true);
  for c in select * from public.space_billing_catalog order by plan_id loop
   u:=gen_random_uuid(); b:=gen_random_uuid(); j:=gen_random_uuid();
   payment:='pay_fixture_'||u::text; membership:='mem_fixture_'||u::text; checkout:='ch_fixture_'||u::text;
   insert into auth.users(id,email) values(u,'fixture-'||u::text||'@example.test');
   insert into public.profiles(id,email) values(u,'fixture-'||u::text||'@example.test');
   if not public.space_billing_claim_checkout(u,b,c.plan_id) then raise exception 'claim_failed'; end if;
   if public.space_billing_claim_checkout(u,gen_random_uuid(),c.plan_id) then raise exception 'duplicate_checkout_allowed'; end if;
   update public.space_billing_bindings set checkout_id=checkout where id=b;
   e:=ts+c.term_days*interval '24 hours';
   result:=public.space_billing_register_paid(u,b,checkout,payment,membership,c.plan_id,c.subtotal_cents,c.subtotal_cents,ts,e,ts,false);
   if result<>'registered' then raise exception 'registration_failed'; end if;
   result:=public.space_billing_register_paid(u,b,checkout,payment,membership,c.plan_id,c.subtotal_cents,c.subtotal_cents,ts,e,ts,false);
   if result<>'already_registered' then raise exception 'duplicate_payment_failed'; end if;
   if (select count(*) from public.space_billing_grants where payment_id=payment)<>c.installments or
      exists(select 1 from public.space_billing_grants where payment_id=payment and (credits<>c.monthly_credits or available_at<>ts+(installment-1)*interval '720 hours')) then raise exception 'grant_schedule_failed';end if;
   w:=public.space_billing_balance(u);if (w->>'available')::integer<>c.monthly_credits then raise exception 'first_installment_failed';end if;
   a:=public.space_design_wallet_transition(u,j,'reserve',h,'generate');if (a->>'state')<>'reserved' then raise exception 'reserve_failed';end if;
   a:=public.space_design_wallet_transition(u,j,'reserve',h,'generate');if (a->>'idempotent')::boolean is distinct from true then raise exception 'reserve_duplicate_failed';end if;
   w:=public.space_billing_balance(u);if (w->>'available')::integer<>c.monthly_credits-1 then raise exception 'reserve_balance_failed';end if;
   begin perform public.space_design_wallet_transition(u,j,'capture',h,'generate',h);raise exception 'capture_was_allowed'; exception when raise_exception then if sqlerrm<>'capture_denied' then raise;end if;end;
   a:=public.space_design_wallet_transition(u,j,'refund',h);if a->>'state'<>'refunded' then raise exception 'refund_failed';end if;
   w:=public.space_billing_balance(u);if (w->>'available')::integer<>c.monthly_credits then raise exception 'refund_balance_failed';end if;
   if c.renewing then
    -- Advance the synthetic previous term to expiry without changing database clock.
    update public.space_billing_terms set starts_at=ts-interval '720 hours',ends_at=ts,paid_at=ts-interval '720 hours' where payment_id=payment;
    update public.space_billing_grants set available_at=ts-interval '720 hours' where payment_id=payment;
    renewal:='pay_renewal_'||u::text;
    result:=public.space_billing_register_paid(u,b,null,renewal,membership,c.plan_id,c.subtotal_cents,c.subtotal_cents,ts,e,ts,true);
    if result<>'registered' or (select count(*) from public.space_billing_grants where payment_id=renewal)<>1 then raise exception 'renewal_failed';end if;
    payment:=renewal;
   end if;
   if public.space_billing_hold('evt_fixture_'||u::text,'refund.created',payment,membership)<>1 then raise exception 'hold_failed';end if;
   if public.space_billing_hold('evt_fixture_'||u::text,'refund.created',payment,membership)<>0 then raise exception 'hold_duplicate_failed';end if;
   if (public.space_billing_balance(u)->>'available')::integer<>0 then raise exception 'held_balance_failed';end if;
   n:=n+1;
  end loop;
  if n<>6 then raise exception 'expected_six_plans';end if;
  -- Intentional subtransaction rollback; no fixture user, payment, tariff or credit persists.
  raise exception using errcode='Z2680',message='fixture_success_rollback';
 exception when sqlstate 'Z2680' then null;
 end;
end
$fixture$;
select 'PASS: six plans, duplicate binding/payment, installments, reserve/refund, capture fence, monthly renewal, reversal and rollback' as result,
 (select count(*) from public.space_billing_terms) as persisted_terms,
 (select count(*) from public.space_design_tariffs) as persisted_tariffs,
 (select count(*) from public.space_design_jobs) as persisted_jobs;
