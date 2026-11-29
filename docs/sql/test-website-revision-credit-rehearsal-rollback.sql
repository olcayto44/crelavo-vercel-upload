-- Isolated database only. All fixture jobs, holds, debits and events are rolled back.
begin;
do $rehearsal$
declare actor uuid; job uuid; before_wallet public.credit_balances%rowtype; after_wallet public.credit_balances%rowtype; c jsonb; f jsonb; cost int; n int; h text; token uuid; artifact text; receipt jsonb;
begin
 select user_id into strict actor from public.production_requests where id='a2f62741-e1f7-473f-8c85-7f24290a1d60' and production_type='website' and status='ready';
 select * into strict before_wallet from public.credit_balances where user_id=actor for update;
 if before_wallet.balance-before_wallet.reserved<40 then raise exception 'isolated_rehearsal_balance_insufficient';end if;
 for n in 1..2 loop
  job:=gen_random_uuid();cost:=n*10;h:=encode(sha256(convert_to(job::text,'UTF8')),'hex');
  perform public.studio_stage_create(actor,job,'website_revision_test','Isolated revision billing fixture',h,'website-revision-rehearsal-v1',jsonb_build_array(jsonb_build_object('operation','website_revision_fixture','input',jsonb_build_object('fixture',true,'sequence',n),'credits',cost)),false);
  c:=public.studio_stage_claim(actor,job,h);
  if c->>'claimed'<>'true' or (c->>'credits')::int<>cost then raise exception 'revision_claim_failed';end if;
  token:=(c->>'token')::uuid;
  select * into strict after_wallet from public.credit_balances where user_id=actor;
  if after_wallet.reserved<>before_wallet.reserved+cost or after_wallet.balance<>before_wallet.balance-(case when n=2 then 10 else 0 end) then raise exception 'revision_hold_mismatch';end if;
  artifact:=encode(convert_to(jsonb_build_object('fixture',true,'sequence',n,'proposal','Synthetic local rehearsal; not provider output')::text,'UTF8'),'base64');
  receipt:=jsonb_build_object('sha256',encode(sha256(decode(artifact,'base64')),'hex'),'providerRequestId','fixture_'||replace(job::text,'-',''),'fixture',true);
  f:=public.studio_stage_finish(actor,job,0,token,'ready',receipt,artifact,null);
  if f->>'state'<>'ready' then raise exception 'revision_settlement_failed';end if;
  f:=public.studio_stage_finish(actor,job,0,token,'ready',receipt,artifact,null);
  if f->>'idempotent'<>'true' then raise exception 'revision_duplicate_settlement';end if;
  select * into strict after_wallet from public.credit_balances where user_id=actor;
  if after_wallet.reserved<>before_wallet.reserved or after_wallet.balance<>before_wallet.balance-(case when n=2 then 30 else 10 end) then raise exception 'revision_debit_mismatch';end if;
  if (select count(*) from public.credit_events where user_id=actor and note='studio-stage:'||job::text||':0' and type='spend' and amount=cost)<>1 then raise exception 'revision_event_mismatch';end if;
 end loop;
 job:=gen_random_uuid();h:=encode(sha256(convert_to(job::text,'UTF8')),'hex');
 perform public.studio_stage_create(actor,job,'website_revision_test','Isolated insufficient credit fixture',h,'website-revision-rehearsal-v1',jsonb_build_array(jsonb_build_object('operation','website_revision_fixture','input',jsonb_build_object('fixture',true),'credits',100000)),false);
 c:=public.studio_stage_claim(actor,job,h);
 if c->>'state'<>'paused_credits' or c->>'claimed'<>'false' then raise exception 'revision_insufficient_credit_gate_failed';end if;
 select * into strict after_wallet from public.credit_balances where user_id=actor;
 if after_wallet.balance<>before_wallet.balance-30 or after_wallet.reserved<>before_wallet.reserved then raise exception 'revision_insufficient_credit_mutated_wallet';end if;
 job:=gen_random_uuid();h:=encode(sha256(convert_to(job::text,'UTF8')),'hex');
 perform public.studio_stage_create(actor,job,'website_revision_test','Isolated release fixture',h,'website-revision-rehearsal-v1',jsonb_build_array(jsonb_build_object('operation','website_revision_fixture','input',jsonb_build_object('fixture',true),'credits',10)),false);
 c:=public.studio_stage_claim(actor,job,h);
 f:=public.studio_stage_finish(actor,job,0,(c->>'token')::uuid,'not_dispatched',null,null,'fixture_never_dispatched');
 if f->>'state'<>'queued' or (f->>'released')::int<>10 then raise exception 'revision_release_failed';end if;
 select * into strict after_wallet from public.credit_balances where user_id=actor;
 if after_wallet.balance<>before_wallet.balance-30 or after_wallet.reserved<>before_wallet.reserved then raise exception 'revision_release_mutated_balance';end if;
end $rehearsal$;
rollback;
select 'PASS: two sequential fixture settlements, duplicate protection, insufficient credit pause and no-dispatch release; rollback only' as result;
