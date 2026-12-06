-- Verify initial reservation and append-only approval reservation independently.
create or replace function public.studio_legacy_hold_proven(p_user uuid,p_job uuid,p_metadata jsonb,p_total int)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare a int; x int; n int; m int;
begin
 if p_user is null or p_job is null or p_total is null or p_total<0 or coalesce(p_metadata->>'atomicCreateReservedCredits','') !~ '^[0-9]{1,7}$' then return false;end if;
 if p_metadata ? 'atomicApprovalExtraCredits' and coalesce(p_metadata->>'atomicApprovalExtraCredits','') !~ '^[0-9]{1,4}$' then return false;end if;
 a:=(p_metadata->>'atomicCreateReservedCredits')::int;x:=coalesce((p_metadata->>'atomicApprovalExtraCredits')::int,0);
 if x not in (0,600,800) or a+x<>p_total then return false;end if;
 select count(*) into n from public.credit_events where user_id=p_user and note='legacy-production:'||p_job::text;
 select count(*) into m from public.credit_events where user_id=p_user and note='legacy-approval:'||p_job::text;
 return n=case when a>0 then 1 else 0 end and m=case when x>0 then 1 else 0 end
 and (a=0 or exists(select 1 from public.credit_events where user_id=p_user and type='reserve' and note='legacy-production:'||p_job::text and amount=a))
 and (x=0 or exists(select 1 from public.credit_events where user_id=p_user and type='reserve' and note='legacy-approval:'||p_job::text and amount=x));
end $$;
revoke all on function public.studio_legacy_hold_proven(uuid,uuid,jsonb,int) from public,anon,authenticated;
grant execute on function public.studio_legacy_hold_proven(uuid,uuid,jsonb,int) to service_role;

-- The server's fixed offer prices, not the browser, determine the extra reservation.
create or replace function public.studio_legacy_approve(p_user uuid,p_job uuid,p_option text,p_confirmed_extra int)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.credit_balances%rowtype;j public.production_requests%rowtype;x int;a int; n int;
begin
 if p_user is null or p_job is null or p_option is null or p_confirmed_extra is null then return jsonb_build_object('state','invalid');end if;
 x:=case p_option when 'Best-selling ad formula' then 0 when 'Premium brand tone' then 800 when 'Aggressive TikTok sales angle' then 600 else null end;
 if x is null or x<>p_confirmed_extra then return jsonb_build_object('state','terms_mismatch');end if;
 if not exists(select 1 from public.production_requests where id=p_job and user_id=p_user) then return jsonb_build_object('state','not_found');end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found then return jsonb_build_object('state','wallet_unverified');end if;
 select * into j from public.production_requests where id=p_job and user_id=p_user for update;
 if not found then return jsonb_build_object('state','not_found');end if;
 if j.approval_status='answered' then
  if j.approval_answer->>'selectedOption'=p_option and j.approval_answer->'extraCredits'=to_jsonb(x) and j.request_metadata->'atomicApprovalExtraCredits'=to_jsonb(x) then return jsonb_build_object('state','already_answered','production',to_jsonb(j));end if;
  return jsonb_build_object('state','terms_mismatch');
 end if;
 a:=j.reserved_credits;
 if j.status is distinct from 'queued' or j.generation_status is distinct from 'automation_queued' or j.started_at is not null or j.approval_status is distinct from 'waiting'
 or j.request_metadata->>'atomicApprovalPolicy' is distinct from 'product-ad-v1'
 or j.request_metadata ? 'atomicApprovalExtraCredits'
 or j.legal_acceptance_snapshot->'accepted' is distinct from 'true'::jsonb
 or coalesce(j.output_json,'{}'::jsonb) ?| array['visualJob','renderJob','providerJob','providerJobId','provider_job_id','providerStartDiagnostic','creditResolution','finalImageUrl','finalVideoUrl']
 or a is null or a<=0 or a>1000000 or not public.studio_legacy_hold_proven(p_user,p_job,j.request_metadata,a)
 or jsonb_typeof(j.approval_options) is distinct from 'array' then return jsonb_build_object('state','review_required');end if;
 select count(*) into n from jsonb_array_elements(j.approval_options) v where v->>'label'=p_option and v->'extraCredits'=to_jsonb(x);
 if n<>1 then return jsonb_build_object('state','terms_mismatch');end if;
 if least(w.balance,w.reserved,w.current_subscription_credits,w.rolled_over_credits,w.topup_credits,w.bonus_credits)<0
 or w.reserved<a or w.reserved>w.balance or w.balance::bigint<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.topup_credits+w.bonus_credits
 or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0)
 or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)
 then return jsonb_build_object('state','wallet_unverified');end if;
 if w.balance-w.reserved<x then return jsonb_build_object('state','insufficient','available',w.balance-w.reserved,'needed',x);end if;
 if x>0 then
  update public.credit_balances set reserved=reserved+x,updated_at=now() where user_id=p_user;
  insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',x,'legacy-approval:'||p_job::text);
 end if;
 update public.production_requests set approval_status='answered',approval_answer=jsonb_build_object('selectedOption',p_option,'extraCredits',x,'answeredAt',now()),extra_credit_required=0,reserved_credits=a+x,request_metadata=jsonb_set(request_metadata,'{atomicApprovalExtraCredits}',to_jsonb(x),true),updated_at=now() where id=p_job returning * into j;
 return jsonb_build_object('state','answered','production',to_jsonb(j),'extra_reserved',x);
end $$;
revoke all on function public.studio_legacy_approve(uuid,uuid,text,int) from public,anon,authenticated;
grant execute on function public.studio_legacy_approve(uuid,uuid,text,int) to service_role;

create or replace function public.studio_legacy_create(p_user uuid,p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare w credit_balances%rowtype; j production_requests%rowtype; a integer; e integer; f text; have_wallet boolean; ad boolean; md jsonb;
begin
 if p_user is null or p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>2000000 or p_payload->>'user_id' is distinct from p_user::text or p_payload->>'status' is distinct from 'queued' then raise exception 'legacy_create_invalid';end if;
 a:=(p_payload->>'reserved_credits')::integer;e:=(p_payload->>'estimated_credits')::integer;f:=lower(regexp_replace(trim(p_payload#>>'{request_metadata,requestFingerprint}'),'[[:space:]]+',' ','g'));
 if a is null or a<0 or a>1000000 or f is null or length(f) not between 1 and 32000 or e is null or e<a or e>1000000 or coalesce(p_payload->>'title','')='' or coalesce(p_payload->>'production_type','')='' or jsonb_typeof(p_payload->'legal_acceptance_snapshot') is distinct from 'object' then raise exception 'legacy_create_terms_invalid';end if;
 ad:=lower(trim(coalesce(p_payload->>'package_id',''))) in ('campaign_product_ad_video','ecommerce_product_ad_video','product_ad_video') or lower(trim(coalesce(p_payload->>'production_type',''))) in ('campaign','ecommerce_product_ad_video','product_ad_video');
 md:=jsonb_set((p_payload->'request_metadata')-'atomicApprovalPolicy'-'atomicApprovalExtraCredits','{atomicCreateReservedCredits}',to_jsonb(a),true);
 if ad then md:=jsonb_set(md,'{atomicApprovalPolicy}','"product-ad-v1"'::jsonb,true);end if;
 perform pg_advisory_xact_lock(hashtextextended('studio-legacy-create:'||p_user::text,0));
 select * into w from credit_balances where user_id=p_user for update;have_wallet:=found;
 select * into j from (select * from production_requests where user_id=p_user and status<>'deleted' order by created_at desc limit 20) q
 where q.status not in ('failed','cancelled') and lower(regexp_replace(trim(q.request_metadata->>'requestFingerprint'),'[[:space:]]+',' ','g'))=f limit 1;
 if found then
  -- Never treat a price, package or initial reservation change as an identical replay.
  -- Older rows without immutable reservation terms require reconciliation, not a new charge.
  if j.production_type is distinct from p_payload->>'production_type' or j.package_id is distinct from p_payload->>'package_id' or j.estimated_credits is distinct from e or j.request_metadata->'atomicCreateReservedCredits' is distinct from to_jsonb(a) then
   return jsonb_build_object('state','reconcile_required','code','idempotency_terms_mismatch');
  end if;
  return jsonb_build_object('state','existing','production',to_jsonb(j));
 end if;
 if a>0 and (not have_wallet or w.balance-w.reserved<a) then return jsonb_build_object('state','insufficient','available',case when have_wallet then greatest(0,w.balance-w.reserved) else 0 end);end if;
 if have_wallet and (least(w.balance,w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.reserved>w.balance or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits) then return jsonb_build_object('state','reconcile_required');end if;
 insert into production_requests(user_id,production_type,package_id,title,prompt,status,generation_status,request_metadata,input_json,materials_json,estimated_credits,reserved_credits,output_json,admin_notes,legal_acceptance_snapshot,approval_status,approval_question,approval_options,extra_credit_required)
 values(p_user,p_payload->>'production_type',p_payload->>'package_id',p_payload->>'title',p_payload->>'prompt','queued',p_payload->>'generation_status',md,p_payload->'input_json',p_payload->'materials_json',e,a,p_payload->'output_json',p_payload->>'admin_notes',p_payload->'legal_acceptance_snapshot',case when ad then 'waiting' else 'none' end,case when ad then 'Which creative direction should automation use before starting ad production?' else null end,case when ad then '[{"label":"Best-selling ad formula","description":"Hook, problem, solution, proof and CTA structure.","extraCredits":0},{"label":"Premium brand tone","description":"More upscale visual language and a trust-building voice tone.","extraCredits":800},{"label":"Aggressive TikTok sales angle","description":"Strong first-three-seconds hook and fast editing rhythm.","extraCredits":600}]'::jsonb else '[]'::jsonb end,0) returning * into j;
 if a>0 then
  update credit_balances set reserved=reserved+a,updated_at=now() where user_id=p_user;
  insert into credit_events(user_id,type,amount,note) values(p_user,'reserve',a,'legacy-production:'||j.id::text);
 end if;
 return jsonb_build_object('state','created','production',to_jsonb(j));
end $$;
revoke all on function public.studio_legacy_create(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_legacy_create(uuid,jsonb) to service_role;

create or replace function public.studio_legacy_refund_reviewed(p_production uuid)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare u uuid; w credit_balances%rowtype; j production_requests%rowtype; a integer; proof_count integer; res jsonb;
begin
 if p_production is null then raise exception 'legacy_refund_invalid';end if;
 select user_id into u from production_requests where id=p_production;
 if not found then return jsonb_build_object('state','not_found');end if;
 select * into w from credit_balances where user_id=u for update;
 if not found then return jsonb_build_object('state','reconcile_required');end if;
 select * into j from production_requests where id=p_production and user_id=u for update;
 if not found then return jsonb_build_object('state','reconcile_required');end if;
 if j.status='failed' and j.reserved_credits=0 and j.output_json#>>'{creditResolution,status}'='refunded_reserved' and j.output_json#>>'{creditResolution,atomicLegacyRefund}'='true' then
  return jsonb_build_object('state','already_refunded','production',to_jsonb(j),'balance',jsonb_build_object('balance',w.balance,'reserved',w.reserved),'refunded_credits',0,'spent_credits',0);
 end if;
 a:=j.reserved_credits;
 if j.status is distinct from 'failed' or j.output_json#>>'{creditResolution,status}' is distinct from 'admin_review_required' or a is null or a<=0 or not public.studio_legacy_hold_proven(j.user_id,j.id,j.request_metadata,a) then
  return jsonb_build_object('state','reconcile_required');
 end if;
 select case when public.studio_legacy_hold_proven(u,p_production,j.request_metadata,a) then 1 else 0 end into proof_count;
 if proof_count<>1 or exists(select 1 from credit_events where user_id=u and type='refund' and note='legacy-refund:'||p_production::text) or w.reserved<a or w.reserved>w.balance or least(w.balance,w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits then
  return jsonb_build_object('state','reconcile_required');
 end if;
 res:=coalesce(j.output_json->'creditResolution','{}'::jsonb)||jsonb_build_object('status','refunded_reserved','refundedCredits',a,'releasedReservedCredits',a,'spentCredits',0,'resolvedAt',now(),'atomicLegacyRefund',true);
 update credit_balances set reserved=reserved-a,updated_at=now() where user_id=u returning * into w;
 insert into credit_events(user_id,type,amount,note) values(u,'refund',a,'legacy-refund:'||p_production::text);
 update production_requests set reserved_credits=0,output_json=jsonb_set(coalesce(output_json,'{}'::jsonb),'{creditResolution}',res,true),admin_notes='Reserved credits released atomically after admin review.',updated_at=now() where id=p_production returning * into j;
 return jsonb_build_object('state','refunded','production',to_jsonb(j),'balance',jsonb_build_object('balance',w.balance,'reserved',w.reserved),'refunded_credits',a,'spent_credits',0);
end $$;
revoke all on function public.studio_legacy_refund_reviewed(uuid) from public,anon,authenticated;
grant execute on function public.studio_legacy_refund_reviewed(uuid) to service_role;

-- Atomic expiry candidate: only a never-started atomic job with its own hold.
-- Do not enable until provider start/claim and all legacy wallet writers use compatible locks.
create or replace function public.studio_legacy_expire_unstarted(p_production uuid)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare u uuid; w credit_balances%rowtype; j production_requests%rowtype; a integer; n integer; res jsonb; have_wallet boolean;
begin
 if p_production is null then raise exception 'legacy_expiry_invalid';end if;
 select user_id into u from production_requests where id=p_production;
 if not found then return jsonb_build_object('state','not_found');end if;
 select * into w from credit_balances where user_id=u for update;have_wallet:=found;
 select * into j from production_requests where id=p_production and user_id=u for update;
 if not found then return jsonb_build_object('state','reconcile_required');end if;
 if j.status='cancelled' and j.reserved_credits=0 and j.output_json#>>'{creditResolution,atomicLegacyExpiry}'='true' then return jsonb_build_object('state','already_expired','released_credits',0);end if;
 a:=j.reserved_credits;
 if j.status is distinct from 'queued' or j.generation_status is null or j.generation_status not in ('automation_queued','waiting_provider_config') or coalesce(j.automation_status,'queued') not in ('queued','waiting_provider_config') or j.created_at>now()-interval '24 hours' or j.started_at is not null or a is null or a<0 or not public.studio_legacy_hold_proven(j.user_id,j.id,j.request_metadata,a) or coalesce(j.output_json,'{}'::jsonb) ?| array['visualJob','renderJob','providerJob','providerJobId','provider_job_id','providerStartDiagnostic','creditResolution','finalImageUrl','finalVideoUrl'] then
  return jsonb_build_object('state','reconcile_required');
 end if;
 if a>0 then
  if not have_wallet then return jsonb_build_object('state','reconcile_required');end if;
  select case when public.studio_legacy_hold_proven(u,p_production,j.request_metadata,a) then 1 else 0 end into n;
  if n<>1 or exists(select 1 from credit_events where user_id=u and type='refund' and note='legacy-expire:'||p_production::text) or w.reserved<a or w.reserved>w.balance or least(w.balance,w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits then return jsonb_build_object('state','reconcile_required');end if;
  update credit_balances set reserved=reserved-a,updated_at=now() where user_id=u;
  insert into credit_events(user_id,type,amount,note) values(u,'refund',a,'legacy-expire:'||p_production::text);
 end if;
 res:=jsonb_build_object('status','expired_before_provider_start_refunded','reason','provider_not_started_within_24h','spentCredits',0,'refundedCredits',a,'releasedReservedCredits',a,'resolvedAt',now(),'atomicLegacyExpiry',true);
 update production_requests set status='cancelled',automation_status='expired_before_provider_start',generation_status='expired_no_provider_cost',reserved_credits=0,output_json=coalesce(output_json,'{}'::jsonb)||jsonb_build_object('creditResolution',res,'autoExpiredBeforeProviderStart',true,'autoExpiredAt',now()),admin_notes='Atomically expired unstarted production; no customer spend.',updated_at=now() where id=p_production;
 return jsonb_build_object('state','expired','released_credits',a);
end $$;
revoke all on function public.studio_legacy_expire_unstarted(uuid) from public,anon,authenticated;
grant execute on function public.studio_legacy_expire_unstarted(uuid) to service_role;

-- Member cancellation candidate, before provider start only. Maintain existing 50% fee.
-- Enable only when provider claims and competing legacy writers use compatible locks.
create or replace function public.studio_legacy_cancel_unstarted(p_user uuid,p_production uuid)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare w credit_balances%rowtype; j production_requests%rowtype; a integer; fee integer; released integer; n integer; rem integer; r integer;c integer;b integer;t integer; take integer; res jsonb; have_wallet boolean;
begin
 if p_user is null or p_production is null then raise exception 'legacy_cancel_invalid';end if;
 if not exists(select 1 from production_requests where id=p_production and user_id=p_user) then return jsonb_build_object('state','not_found');end if;
 select * into w from credit_balances where user_id=p_user for update;have_wallet:=found;
 select * into j from production_requests where id=p_production and user_id=p_user for update;
 if not found then return jsonb_build_object('state','not_found');end if;
 if j.status='cancelled' and j.reserved_credits=0 and j.output_json#>>'{creditResolution,atomicLegacyCancel}'='true' then
  return jsonb_build_object('state','already_cancelled','production',to_jsonb(j),'cancellation_fee',(j.output_json#>>'{creditResolution,spentCredits}')::int,'refund_amount',(j.output_json#>>'{creditResolution,releasedReservedCredits}')::int);
 end if;
 a:=j.reserved_credits;
 if j.status is distinct from 'queued' or j.generation_status is null or j.generation_status not in ('automation_queued','waiting_provider_config') or coalesce(j.automation_status,'queued') not in ('queued','waiting_provider_config') or j.started_at is not null or a is null or a<0 or not public.studio_legacy_hold_proven(j.user_id,j.id,j.request_metadata,a) or coalesce(j.output_json,'{}'::jsonb) ?| array['visualJob','renderJob','providerJob','providerJobId','provider_job_id','providerStartDiagnostic','creditResolution','finalImageUrl','finalVideoUrl'] then
  return jsonb_build_object('state','reconcile_required');
 end if;
 fee:=(a+1)/2;released:=a-fee;
 if a>0 then
  if not have_wallet then return jsonb_build_object('state','reconcile_required');end if;
  select case when public.studio_legacy_hold_proven(p_user,p_production,j.request_metadata,a) then 1 else 0 end into n;
  if n<>1 or exists(select 1 from credit_events where user_id=p_user and note in ('legacy-cancel-spend:'||p_production::text,'legacy-cancel-release:'||p_production::text)) or w.reserved<a or w.reserved>w.balance or least(w.balance,w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits then return jsonb_build_object('state','reconcile_required');end if;
  rem:=fee;r:=w.rolled_over_credits;c:=w.current_subscription_credits;b:=w.bonus_credits;t:=w.topup_credits;
  take:=least(r,rem);r:=r-take;rem:=rem-take;
  take:=least(c,rem);c:=c-take;rem:=rem-take;
  take:=least(b,rem);b:=b-take;rem:=rem-take;
  take:=least(t,rem);t:=t-take;rem:=rem-take;
  if rem<>0 then raise exception 'wallet_bucket_mismatch';end if;
  update credit_balances set balance=balance-fee,reserved=reserved-a,rolled_over_credits=r,current_subscription_credits=c,bonus_credits=b,topup_credits=t,updated_at=now() where user_id=p_user;
  if fee>0 then insert into credit_events(user_id,type,amount,note) values(p_user,'spend',fee,'legacy-cancel-spend:'||p_production::text);end if;
  if released>0 then insert into credit_events(user_id,type,amount,note) values(p_user,'refund',released,'legacy-cancel-release:'||p_production::text);end if;
 end if;
 res:=jsonb_build_object('status','cancelled_half_spent','reason','member_cancelled_or_abandoned','spentCredits',fee,'releasedReservedCredits',released,'finalizedAt',now(),'atomicLegacyCancel',true);
 update production_requests set status='cancelled',automation_status='cancelled',generation_status='cancelled_by_member',cancellation_fee_credits=fee,reserved_credits=0,output_json=coalesce(output_json,'{}'::jsonb)||jsonb_build_object('creditResolution',res),error_message='Cancelled by member. Existing 50% reservation fee applied.',updated_at=now() where id=p_production returning * into j;
 return jsonb_build_object('state','cancelled','production',to_jsonb(j),'cancellation_fee',fee,'refund_amount',released);
end $$;
revoke all on function public.studio_legacy_cancel_unstarted(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_legacy_cancel_unstarted(uuid,uuid) to service_role;

-- No balance changes on ambiguous failure. Preserve any real provider evidence.
create or replace function public.studio_legacy_hold_failed_start(p_user uuid,p_production uuid,p_reason text,p_known_job boolean)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare j production_requests%rowtype; o jsonb; resolution jsonb; local_block boolean;
begin
 if p_user is null or p_production is null or p_known_job is null or p_reason is null or p_reason not in ('talking_start','ecommerce_pipeline','frame_extraction','missing_reference','image_pipeline','presenter_route_block','video_no_job','unexpected_start_failure') then raise exception 'legacy_failure_review_invalid';end if;
 select * into j from production_requests where id=p_production and user_id=p_user for update;
 if not found then return jsonb_build_object('state','not_found');end if;
 o:=coalesce(j.output_json,'{}'::jsonb);
 if j.status in ('ready','completed','cancelled','deleted') then return jsonb_build_object('state','closed');end if;
 if p_known_job or o ?| array['providerJob','providerJobId','provider_job_id','renderJob','visualJob','finalImageUrl','finalVideoUrl'] then return jsonb_build_object('state','provider_poll_required');end if;
 if o#>>'{creditResolution,status}' in ('provider_outcome_unconfirmed','admin_review_required') then return jsonb_build_object('state','already_in_review');end if;
 if o ? 'creditResolution' then return jsonb_build_object('state','reconcile_required');end if;
 local_block:=p_reason in ('missing_reference','presenter_route_block') and j.started_at is null and j.status='queued' and j.generation_status in ('automation_queued','waiting_provider_config') and coalesce(j.automation_status,'queued') in ('queued','waiting_provider_config');
 resolution:=jsonb_build_object('status',case when local_block then 'admin_review_required' else 'provider_outcome_unconfirmed' end,'reason',p_reason,'reservedCredits',j.reserved_credits,'recordedAt',now(),'automaticRefundAllowed',false);
 update production_requests set status='failed',automation_status='admin_recovery_required',generation_status='provider_outcome_reconciliation_required',output_json=o||jsonb_build_object('creditResolution',resolution),admin_notes='Provider outcome requires verification. Reservation retained; no automated credit mutation.',error_message='Production requires review before settlement.',updated_at=now() where id=p_production;
 return jsonb_build_object('state','review_required');
end $$;
revoke all on function public.studio_legacy_hold_failed_start(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.studio_legacy_hold_failed_start(uuid,uuid,text,boolean) to service_role;

-- Candidate: settle only server-validated, stored video delivery.
create or replace function public.studio_legacy_settle_video(p_user uuid,p_job uuid,p_stamp timestamptz,p_bucket text,p_object text,p_url text,p_output jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare w credit_balances%rowtype; j production_requests%rowtype; a int; n int; rem int; r int; c int; b int; t int; take int;
begin
 if p_user is null or p_job is null or p_stamp is null or p_bucket is null or p_object is null or p_url is null or p_output is null then raise exception 'invalid_settlement'; end if;
 if not exists(select 1 from production_requests where id=p_job and user_id=p_user) then return jsonb_build_object('state','not_found');end if;
 if p_bucket is distinct from 'studio-final-private' or p_object !~ ('^'||p_user::text||'/'||p_job::text||'/[0-9a-f]{64}[.]mp4$') then raise exception 'invalid_object'; end if;
 if not exists(select 1 from storage.buckets where id=p_bucket and public=false) then return jsonb_build_object('state','private_bucket_unverified');end if;
 if p_url is distinct from '/api/productions/'||p_job::text||'/delivery?file=video' then raise exception 'invalid_delivery_url'; end if;
 if not exists(select 1 from production_requests where id=p_job and user_id=p_user) then return jsonb_build_object('state','not_found'); end if;
 select * into w from credit_balances where user_id=p_user for update;
 if not found then return jsonb_build_object('state','reconcile_required'); end if;
 select * into j from production_requests where id=p_job and user_id=p_user for update;
 if not found then return jsonb_build_object('state','not_found'); end if;
 if j.status='ready' and j.reserved_credits=0 and j.output_json#>>'{creditResolution,atomicLegacyVideoSettlement}'='true' then
  if j.delivery_link is distinct from p_url then return jsonb_build_object('state','reconcile_required'); end if;
  return jsonb_build_object('state','already_settled','production',to_jsonb(j),'charged',0);
 end if;
 a:=j.reserved_credits;
 if j.updated_at is distinct from p_stamp or j.status not in ('queued','in_production') or coalesce(j.output_json,'{}'::jsonb) ? 'creditResolution' or a is null or a<=0 then return jsonb_build_object('state','reconcile_required'); end if;
 if not public.studio_legacy_hold_proven(j.user_id,j.id,j.request_metadata,a) then return jsonb_build_object('state','reconcile_required'); end if;
 if (p_output#>>'{readyGate,passed}') is distinct from 'true' or (p_output#>'{readyGate,missing}') is distinct from '[]'::jsonb or (p_output#>>'{qualityGate,status}') is distinct from 'passed' then return jsonb_build_object('state','quality_unverified'); end if;
 if (p_output#>>'{finalAssetMirror,status}') is distinct from 'private_verified_video' or (p_output#>>'{finalAssetMirror,storedUrl}') is distinct from p_url or (p_output->>'finalVideoUrl') is distinct from p_url or coalesce(p_output->>'providerStatus','') !~ '_succeeded$' then return jsonb_build_object('state','artifact_unverified'); end if;
 if (p_output#>>'{mediaProof,status}') is distinct from 'decoded_mp4' or coalesce(p_output#>>'{mediaProof,sha256}','') !~ '^[0-9a-f]{64}$' or coalesce(p_output#>>'{mediaProof,byteLength}','') !~ '^[0-9]{1,8}$' or coalesce(p_output#>>'{mediaProof,durationSeconds}','') !~ '^[0-9]{1,3}([.][0-9]{1,6})?$' then return jsonb_build_object('state','media_unverified');end if;
 if (p_output#>>'{mediaProof,byteLength}')::bigint not between 32 and 67108864 or (p_output#>>'{mediaProof,durationSeconds}')::numeric<=0 or (p_output#>>'{mediaProof,durationSeconds}')::numeric>600 then return jsonb_build_object('state','media_unverified');end if;
 if p_output#>>'{privateVideo,bucket}' is distinct from p_bucket or p_output#>>'{privateVideo,object}' is distinct from p_object or p_output#>>'{privateVideo,sha256}' is distinct from p_output#>>'{mediaProof,sha256}' or p_object is distinct from p_user::text||'/'||p_job::text||'/'||(p_output#>>'{mediaProof,sha256}')||'.mp4' then return jsonb_build_object('state','private_artifact_unverified');end if;
 if not exists(select 1 from storage.objects where bucket_id=p_bucket and name=p_object and metadata->>'mimetype'='video/mp4' and (case when metadata->>'size' ~ '^[0-9]{1,12}$' then (metadata->>'size')::bigint=(p_output#>>'{mediaProof,byteLength}')::bigint else false end)) then return jsonb_build_object('state','artifact_missing'); end if;
 select case when public.studio_legacy_hold_proven(p_user,p_job,j.request_metadata,a) then 1 else 0 end into n;
 if n<>1 or exists(select 1 from credit_events where user_id=p_user and note='legacy-video-spend:'||p_job::text) or w.reserved<a or w.reserved>w.balance or least(w.balance,w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits then return jsonb_build_object('state','reconcile_required'); end if;
 rem:=a;r:=w.rolled_over_credits;c:=w.current_subscription_credits;b:=w.bonus_credits;t:=w.topup_credits;
 take:=least(r,rem);r:=r-take;rem:=rem-take;
 take:=least(c,rem);c:=c-take;rem:=rem-take;
 take:=least(b,rem);b:=b-take;rem:=rem-take;
 take:=least(t,rem);t:=t-take;rem:=rem-take;
 if rem<>0 then raise exception 'wallet_bucket_mismatch'; end if;
 update credit_balances set balance=balance-a,reserved=reserved-a,rolled_over_credits=r,current_subscription_credits=c,bonus_credits=b,topup_credits=t,updated_at=now() where user_id=p_user;
 insert into credit_events(user_id,type,amount,note) values(p_user,'spend',a,'legacy-video-spend:'||p_job::text);
 update production_requests set status='ready',automation_status='completed',generation_status='final_video_ready',preview_url=p_url,delivery_link=p_url,delivery_zip_url=null,reserved_credits=0,output_json=p_output||jsonb_build_object('creditResolution',jsonb_build_object('status','spent_reserved','spentCredits',a,'atomicLegacyVideoSettlement',true,'finalizedAt',now()),'finalizedReservedCredits',a),completed_at=now(),updated_at=now() where id=p_job returning * into j;
 return jsonb_build_object('state','settled','production',to_jsonb(j),'charged',a);
end $$;
revoke all on function public.studio_legacy_settle_video(uuid,uuid,timestamptz,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.studio_legacy_settle_video(uuid,uuid,timestamptz,text,text,text,jsonb) to service_role;

-- A terminal provider response alone is not evidence that every paid subjob
-- failed or that no deliverable exists. Record only a matched server observation.
create or replace function public.studio_legacy_record_terminal_failure(p_user uuid,p_job uuid,p_stamp timestamptz,p_provider text,p_task text,p_status text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare j production_requests%rowtype; o jsonb; res jsonb; matched boolean;
begin
 if p_user is null or p_job is null or p_stamp is null or p_provider is null or p_provider !~ '^[a-zA-Z0-9_-]{1,80}$' or p_task is null or length(p_task) not between 1 and 256 or p_task like 'pending-%' or p_status is null or p_status not in ('failed','cancelled') then raise exception 'invalid_terminal_evidence';end if;
 select * into j from production_requests where id=p_job and user_id=p_user for update;
 if not found then return jsonb_build_object('state','not_found');end if;
 o:=coalesce(j.output_json,'{}'::jsonb);
 if j.status in ('ready','completed','cancelled','deleted') then return jsonb_build_object('state','closed');end if;
 if o#>>'{creditResolution,status}'='provider_outcome_unconfirmed' and o#>>'{creditResolution,provider}'=p_provider and o#>>'{creditResolution,taskId}'=p_task and o#>>'{creditResolution,providerStatus}'=p_status then return jsonb_build_object('state','already_in_review','production',to_jsonb(j));end if;
 if j.updated_at is distinct from p_stamp or j.status not in ('queued','in_production','failed') or o ? 'creditResolution' then return jsonb_build_object('state','reconcile_required');end if;
 select exists(select 1 from jsonb_array_elements(jsonb_build_array(o->'visualJob',o->'renderJob',o->'providerJob') || case when jsonb_typeof(o->'visualJobs')='array' then o->'visualJobs' else '[]'::jsonb end || case when jsonb_typeof(o->'shotJobs')='array' then o->'shotJobs' else '[]'::jsonb end) v where v->>'provider'=p_provider and coalesce(v->>'id',v->>'task_id')=p_task) into matched;
 if not matched then return jsonb_build_object('state','unmatched_provider_task');end if;
 res:=jsonb_build_object('status','provider_outcome_unconfirmed','reason','terminal_provider_observation','provider',p_provider,'taskId',p_task,'providerStatus',p_status,'reservedCredits',j.reserved_credits,'recordedAt',now(),'automaticRefundAllowed',false);
 update production_requests set status='failed',automation_status='admin_recovery_required',generation_status='provider_outcome_reconciliation_required',output_json=o||jsonb_build_object('creditResolution',res),admin_notes='Terminal provider observation requires all-output reconciliation. Reservation unchanged.',error_message='Provider result requires review before settlement.',updated_at=now() where id=p_job returning * into j;
 return jsonb_build_object('state','review_required','production',to_jsonb(j));
end $$;
revoke all on function public.studio_legacy_record_terminal_failure(uuid,uuid,timestamptz,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_legacy_record_terminal_failure(uuid,uuid,timestamptz,text,text,text) to service_role;

create or replace function public.studio_legacy_confirm_zero_cost_refund(p_job uuid,p_stamp timestamptz,p_task text,p_evidence text,p_expected_credits integer,p_reviewer text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare u uuid; j production_requests%rowtype; w credit_balances%rowtype; o jsonb; r jsonb; v jsonb;
begin
 if p_job is null or p_stamp is null or p_task is null or length(p_task) not between 1 and 256 or p_evidence is null or p_evidence !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{7,159}$' or p_expected_credits is null or p_expected_credits<=0 or p_reviewer is null or length(p_reviewer) not between 3 and 254 then raise exception 'refund_evidence_invalid';end if;
 select user_id into u from production_requests where id=p_job;
 if not found then return jsonb_build_object('state','not_found');end if;
 select * into w from credit_balances where user_id=u for update;
 if not found then return jsonb_build_object('state','reconcile_required');end if;
 select * into j from production_requests where id=p_job and user_id=u for update;
 if not found then return jsonb_build_object('state','reconcile_required');end if;
 o:=coalesce(j.output_json,'{}'::jsonb);r:=o->'creditResolution';v:=r->'manualProviderReconciliation';
 if r->>'atomicLegacyRefund'='true' then
  if v->>'taskId'=p_task and v->>'evidenceReference'=p_evidence and v->'credits'=to_jsonb(p_expected_credits) then return public.studio_legacy_refund_reviewed(p_job);end if;
  return jsonb_build_object('state','reconcile_required');
 end if;
 if j.updated_at is distinct from p_stamp or j.status is distinct from 'failed' or j.generation_status is distinct from 'provider_outcome_reconciliation_required' or r->>'status' is distinct from 'provider_outcome_unconfirmed' or r->>'reason' is distinct from 'terminal_provider_observation' or r->>'taskId' is distinct from p_task or j.reserved_credits is distinct from p_expected_credits or not public.studio_legacy_hold_proven(j.user_id,j.id,j.request_metadata,p_expected_credits) then return jsonb_build_object('state','reconcile_required');end if;
 if nullif(j.delivery_link,'') is not null or nullif(j.preview_url,'') is not null or nullif(j.delivery_zip_url,'') is not null or o ?| array['finalVideoUrl','finalImageUrl','privateVideo','deliveryReady','renderJob','characterDialoguePlan','alternatives','shotJobs','visualJobs'] then return jsonb_build_object('state','complex_or_delivered_job_review_required');end if;
 -- Only narrow single-task jobs. The reviewer has checked actual provider billing
 -- and absence of usable output. An evidence reference is an attestation, not a provider receipt.
 if o#>>'{visualJob,id}' is distinct from p_task or o#>>'{visualJob,provider}' is distinct from r->>'provider' or o ? 'providerJob' then return jsonb_build_object('state','complex_or_delivered_job_review_required');end if;
 v:=jsonb_build_object('method','manual_provider_billing_attestation','taskId',p_task,'evidenceReference',p_evidence,'credits',p_expected_credits,'reviewer',p_reviewer,'zeroProviderCostAttested',true,'noUsableOutputAttested',true,'reviewedAt',now());
 update production_requests set output_json=jsonb_set(o,'{creditResolution}',r||jsonb_build_object('status','admin_review_required','manualProviderReconciliation',v),true) where id=p_job;
 r:=public.studio_legacy_refund_reviewed(p_job);
 if r->>'state' is distinct from 'refunded' then raise exception 'atomic_review_refund_rejected';end if;
 return r;
end $$;
revoke all on function public.studio_legacy_confirm_zero_cost_refund(uuid,timestamptz,text,text,integer,text) from public,anon,authenticated;
grant execute on function public.studio_legacy_confirm_zero_cost_refund(uuid,timestamptz,text,text,integer,text) to service_role;
-- Atomic legacy provider-start admission. No provider calls or balance mutation.
create or replace function public.studio_legacy_claim_start(p_user uuid,p_production uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare w public.credit_balances%rowtype; j public.production_requests%rowtype; a integer; n integer;
begin
 if p_user is null or p_production is null then return 'invalid';end if;
 if not exists(select 1 from public.production_requests where id=p_production and user_id=p_user) then return 'not_found';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found then return 'wallet_unverified';end if;
 select * into j from public.production_requests where id=p_production and user_id=p_user for update;
 if not found then return 'not_found';end if;
 if j.started_at is not null then return 'already_started';end if;
 a:=j.reserved_credits;
 if j.production_type='website' or j.status is distinct from 'queued'
 or j.generation_status is distinct from 'automation_queued'
 or coalesce(j.automation_status,'queued')<>'queued'
 or coalesce(j.approval_status,'none') not in ('none','answered')
 or (j.request_metadata->>'atomicApprovalPolicy'='product-ad-v1' and j.approval_status is distinct from 'answered')
 or coalesce(j.extra_credit_required,0)<>0
 or a is null or a<=0 or not public.studio_legacy_hold_proven(p_user,p_production,j.request_metadata,a)
 or j.legal_acceptance_snapshot->'accepted' is distinct from 'true'::jsonb
 or nullif(pg_catalog.to_jsonb(j)->>'provider_job_id','') is not null
 or coalesce(j.output_json,'{}'::jsonb) ?| array['visualJob','renderJob','providerJob','providerJobId','provider_job_id','providerStartDiagnostic','creditResolution','finalImageUrl','finalVideoUrl']
 then return 'review_required';end if;
 select case when public.studio_legacy_hold_proven(p_user,p_production,j.request_metadata,a) then 1 else 0 end into n;
 if n<>1 or w.reserved<a or w.reserved>w.balance
 or least(w.balance,w.reserved,w.current_subscription_credits,w.rolled_over_credits,w.topup_credits,w.bonus_credits)<0
 or w.balance::bigint<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.topup_credits+w.bonus_credits
 or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.current_subscription_credits+w.rolled_over_credits>0)
 or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0)
 then return 'wallet_unverified';end if;
 update public.production_requests set started_at=now(),automation_status='starting',generation_status='atomic_start_claimed',updated_at=now() where id=p_production and user_id=p_user;
 return 'claimed';
end $$;
revoke all on function public.studio_legacy_claim_start(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_legacy_claim_start(uuid,uuid) to service_role;
