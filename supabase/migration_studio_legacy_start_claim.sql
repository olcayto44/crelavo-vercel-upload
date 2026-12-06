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
 or coalesce(j.extra_credit_required,0)<>0
 or a is null or a<=0 or j.request_metadata->'atomicCreateReservedCredits' is distinct from pg_catalog.to_jsonb(a)
 or j.legal_acceptance_snapshot->'accepted' is distinct from 'true'::jsonb
 or nullif(pg_catalog.to_jsonb(j)->>'provider_job_id','') is not null
 or coalesce(j.output_json,'{}'::jsonb) ?| array['visualJob','renderJob','providerJob','providerJobId','provider_job_id','providerStartDiagnostic','creditResolution','finalImageUrl','finalVideoUrl']
 then return 'review_required';end if;
 select count(*) into n from public.credit_events where user_id=p_user and type='reserve' and note='legacy-production:'||p_production::text and amount=a;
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
