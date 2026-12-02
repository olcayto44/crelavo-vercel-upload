-- Read-only Business payment journal gate. Requires positive signed-event evidence.
-- An unresolved reversal is not proof of a clean payment.
create function public.business_payment_journal_clear(p_payment text,p_membership text)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(
 p_payment ~ '^pay_[A-Za-z0-9_-]+$' and p_membership ~ '^mem_[A-Za-z0-9_-]+$'
 and exists(select 1 from public.payment_provider_events e where e.provider='whop' and e.event_type='payment.succeeded' and e.payload->>'creativeService'='true' and e.payload->>'paymentId'=p_payment and e.payload->>'membershipId'=p_membership)
 and not exists(select 1 from public.payment_provider_events e where e.provider='whop' and (
 (e.event_type='credit_reversal_review' and (e.payload->>'originalPaymentId'=p_payment or nullif(e.payload->>'originalPaymentId','') is null))
 or (e.payload->>'creativeService'='true' and e.event_type in ('refund.created','dispute.created','payment.failed','membership.deactivated') and (e.payload->>'paymentId'=p_payment or e.payload->>'membershipId'=p_membership or (nullif(e.payload->>'paymentId','') is null and nullif(e.payload->>'membershipId','') is null)))
 )),false);
$$;
revoke all on function public.business_payment_journal_clear(text,text) from public,anon,authenticated;
grant execute on function public.business_payment_journal_clear(text,text) to service_role;
