-- Apply only after checking for duplicate non-null payment references.
-- No ledger data is changed. NULL manual references remain allowed.
create unique index if not exists partner_commission_payment_reference_uidx on public.partner_commission_ledger(payment_reference);

-- Preserve all legacy values while allowing the existing Whop webhook source.
alter table public.partner_commission_ledger drop constraint partner_commission_ledger_source_check;
alter table public.partner_commission_ledger add constraint partner_commission_ledger_source_check check (source in ('manual_admin','stripe_webhook','payment_link_review','test','whop_webhook'));
