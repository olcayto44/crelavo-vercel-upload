create or replace view public.studio_provider_probe_reconciliation with (security_invoker=true) as
with classified as (
 select case split_part(kind,'_',1) when 'gemini' then 'gemini' when 'minimax' then 'minimax' when 'runway' then 'runway' when 'stability' then 'stability' else 'unknown' end provider,
 case
 when claimed_at is null then 'not_claimed'
 when state='reconcile_required' and kind in ('gemini_generate','gemini_model','gemini_brand','gemini_character','gemini_product') and error_code='gemini_key_missing' and receipt is null and artifact_base64 is null and completed_at is not null then 'local_preflight_rejected'
 when state='ready' and receipt is not null and receipt->>'providerRequestId' is not null then 'output_cost_unconfirmed'
 else 'outcome_cost_unconfirmed' end disposition
 from public.studio_provider_probes
)
select provider,disposition,count(*)::bigint as records from classified group by provider,disposition;
revoke all on public.studio_provider_probe_reconciliation from public,anon,authenticated,service_role;
grant select on public.studio_provider_probe_reconciliation to service_role;
comment on view public.studio_provider_probe_reconciliation is 'Read-only diagnostic classification, not provider usage or invoice evidence. Missing-key classification matches the local preflight path; no ledger mutation, retry or refund.';
