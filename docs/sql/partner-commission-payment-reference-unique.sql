-- Apply only after checking for duplicate non-null payment references.
-- No ledger data is changed. NULL manual references remain allowed.
create unique index if not exists partner_commission_payment_reference_uidx on public.partner_commission_ledger(payment_reference);
