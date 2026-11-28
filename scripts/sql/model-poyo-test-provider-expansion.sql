-- Test environment only. Extend accepted provider identifiers, not executable states.
begin;
alter table public.model_production_jobs drop constraint model_production_jobs_provider_check, add constraint model_production_jobs_provider_check check(provider in ('higgsfield','kie','poyo'));
alter table public.model_provider_cost_receipts drop constraint model_provider_cost_receipts_provider_check, add constraint model_provider_cost_receipts_provider_check check(provider in ('higgsfield','kie','poyo'));
alter table public.model_catalog_drafts drop constraint model_catalog_drafts_provider_check, add constraint model_catalog_drafts_provider_check check(provider in ('higgsfield','kie','poyo','unassigned'));
commit;