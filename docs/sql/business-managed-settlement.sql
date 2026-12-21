-- Owner-attested Whop statement reconciliation. All monetary values are integer USD cents.
-- This is not bank payout evidence or audited accounting; unmatched receipts remain explicitly unconfirmed.
create table public.business_service_settlements(
 id uuid primary key,
 payment_id text not null check(payment_id ~ '^pay_[A-Za-z0-9_-]{3,156}$'),
 user_id uuid not null references auth.users(id) on delete restrict,
 version integer not null check(version>0),
 gross_cents bigint not null check(gross_cents>0),
 processing_cents bigint not null check(processing_cents>=0),
 affiliate_cents bigint not null check(affiliate_cents>=0),
 other_fee_cents bigint not null check(other_fee_cents>=0),
 refund_cents bigint not null check(refund_cents between 0 and gross_cents),
 net_cents bigint not null,
 statement_ref text not null check(length(statement_ref) between 3 and 160),
 statement_date date not null,
 recorded_by text not null check(length(recorded_by) between 3 and 254),
 created_at timestamptz not null default now(),
 unique(payment_id,version),
 check(net_cents=gross_cents-processing_cents-affiliate_cents-other_fee_cents-refund_cents),
 check(processing_cents+affiliate_cents+other_fee_cents<=100000000)
);
create index business_settlements_payment_idx on public.business_service_settlements(payment_id,version desc);
alter table public.business_service_settlements enable row level security;
revoke all on public.business_service_settlements from public,anon,authenticated;
grant select,insert on public.business_service_settlements to service_role;

create function public.business_record_service_settlement(p_id uuid,p_payment text,p_version integer,p_processing bigint,p_affiliate bigint,p_other bigint,p_refund bigint,p_net bigint,p_ref text,p_date date,p_actor text)
returns integer language plpgsql security invoker set search_path='' as $$
declare existing public.business_service_settlements%rowtype; gross bigint; u uuid; paid timestamptz; latest integer; n integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-payment:'||p_payment,0));
 select count(*) into n from (select payment_id from public.business_service_receipts where payment_id=p_payment union all select payment_id from public.business_service_addons where payment_id=p_payment and state in ('paid','review')) s;
 if n<>1 then raise exception 'settlement_receipt_unverified';end if;
 select t.user_id,t.gross,t.paid_at into u,gross,paid from (select user_id,subtotal_cents as gross,paid_at from public.business_service_receipts where payment_id=p_payment union all select user_id,cents::bigint,paid_at from public.business_service_addons where payment_id=p_payment and state in ('paid','review')) t;
 if p_date is null or p_date<((paid at time zone 'UTC')::date) or p_date>current_date or p_processing is null or p_affiliate is null or p_other is null or p_refund is null or p_net is null or least(p_processing,p_affiliate,p_other,p_refund)<0 or p_refund>gross or p_processing+p_affiliate+p_other>100000000 or p_net<>gross-p_processing-p_affiliate-p_other-p_refund then raise exception 'settlement_amount_mismatch';end if;
 select * into existing from public.business_service_settlements where id=p_id;
 if found then
  if existing.payment_id<>p_payment or existing.version<>p_version+1 or existing.processing_cents<>p_processing or existing.affiliate_cents<>p_affiliate or existing.other_fee_cents<>p_other or existing.refund_cents<>p_refund or existing.net_cents<>p_net or existing.statement_ref<>p_ref or existing.statement_date<>p_date or existing.recorded_by<>p_actor then raise exception 'settlement_replay_conflict';end if;
  return existing.version;
 end if;
 select coalesce(max(version),0) into latest from public.business_service_settlements where payment_id=p_payment;
 if p_version is distinct from latest then raise exception 'settlement_version_conflict';end if;
 insert into public.business_service_settlements(id,payment_id,user_id,version,gross_cents,processing_cents,affiliate_cents,other_fee_cents,refund_cents,net_cents,statement_ref,statement_date,recorded_by) values(p_id,p_payment,u,latest+1,gross,p_processing,p_affiliate,p_other,p_refund,p_net,p_ref,p_date,p_actor);
 return latest+1;
end $$;
revoke all on function public.business_record_service_settlement(uuid,text,integer,bigint,bigint,bigint,bigint,bigint,text,date,text) from public,anon,authenticated;
grant execute on function public.business_record_service_settlement(uuid,text,integer,bigint,bigint,bigint,bigint,bigint,text,date,text) to service_role;

-- Snapshot report combines recurring subscriptions and one-time managed extras.
-- A later adverse event invalidates previous reconciliation until a newer statement is recorded.
create or replace function public.business_service_finance_report(p_start timestamptz,p_end timestamptz)
returns jsonb language sql stable security invoker set search_path='' as $$
with all_receipts as (
 select r.user_id,r.payment_id,r.paid_at,r.subtotal_cents,r.total_cents,'subscription'::text as kind,t.status in ('suspended','revoked') or not public.business_payment_journal_clear(t.payment_id,t.membership_id) as adverse
 from public.business_service_receipts r join public.business_creative_terms t on t.id=r.term_id and t.user_id=r.user_id
 union all
 select a.user_id,a.payment_id,a.paid_at,a.cents::bigint,a.total_cents::bigint,'extra'::text,a.state='review' or not public.business_extra_payment_clear(a.payment_id,a.order_id)
 from public.business_service_addons a where a.payment_id is not null and a.state in ('paid','review')
), matched as (
 select r.*,s.id as settlement_id,s.version,s.net_cents,s.processing_cents,s.affiliate_cents,s.other_fee_cents,s.refund_cents,s.statement_date,s.statement_ref,s.created_at as reconciled_at,
 s.id is not null and (not r.adverse or s.refund_cents>0 and not exists(select 1 from public.payment_provider_events e where e.provider='whop' and e.created_at>s.created_at and e.event_type in ('refund.created','dispute.created','payment.failed','membership.deactivated','credit_reversal_review') and (e.payload->>'paymentId'=r.payment_id or e.payload->>'originalPaymentId'=r.payment_id))) as settled
 from all_receipts r left join lateral(select * from public.business_service_settlements q where q.payment_id=r.payment_id and q.user_id=r.user_id order by q.version desc limit 1) s on true
 where r.paid_at>=p_start and r.paid_at<p_end
), receipts as (
 select user_id,count(*) as payments,coalesce(sum(subtotal_cents),0) as subtotal,
 coalesce(sum(total_cents-subtotal_cents),0) as tax,
 coalesce(sum(subtotal_cents) filter(where adverse),0) as under_review,
 count(*) filter(where settled) as settled_count,
 coalesce(sum(net_cents) filter(where settled),0) as settled_net,
 coalesce(sum(processing_cents+affiliate_cents+other_fee_cents) filter(where settled),0) as fees,
 coalesce(sum(refund_cents) filter(where settled),0) as refunds
 from matched group by user_id
), expenses as (
 select o.user_id,coalesce(sum(e.cents),0) as cents from public.business_service_expenses e join public.business_service_orders o on o.id=e.order_id
 where e.incurred_on>=(p_start at time zone 'UTC')::date and e.incurred_on<(p_end at time zone 'UTC')::date group by o.user_id
), accounts as (
 select coalesce(r.user_id,e.user_id) as user_id,coalesce(r.payments,0) as payments,coalesce(r.subtotal,0) as subtotal_cents,coalesce(r.tax,0) as tax_cents,
 coalesce(r.under_review,0) as under_review_cents,coalesce(e.cents,0) as expense_cents,coalesce(r.settled_count,0) as settled_count,coalesce(r.settled_net,0) as settled_net_cents,
 coalesce(r.fees,0) as fee_cents,coalesce(r.refunds,0) as refund_cents
 from receipts r full join expenses e on e.user_id=r.user_id
)
select jsonb_build_object('payments',coalesce(sum(payments),0),'subtotal_cents',coalesce(sum(subtotal_cents),0),'tax_cents',coalesce(sum(tax_cents),0),'under_review_cents',coalesce(sum(under_review_cents),0),'expense_cents',coalesce(sum(expense_cents),0),
 'settled_count',coalesce(sum(settled_count),0),'settled_net_cents',coalesce(sum(settled_net_cents),0),'fee_cents',coalesce(sum(fee_cents),0),'refund_cents',coalesce(sum(refund_cents),0),
 'accounts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.subtotal_cents desc,a.user_id),'[]'::jsonb) from (select * from accounts order by subtotal_cents desc,user_id limit 100) a),
 'payment_rows',(select coalesce(jsonb_agg(to_jsonb(p) order by p.paid_at desc),'[]'::jsonb) from (select payment_id,user_id,paid_at,kind,subtotal_cents,total_cents,adverse,coalesce(version,0) as version,settled,net_cents,processing_cents,affiliate_cents,other_fee_cents,refund_cents,statement_date,statement_ref from matched order by paid_at desc limit 100) p),
 'account_count',count(*)) from accounts;
$$;

-- Activation and initial revenue receipt must be committed atomically.
create function public.business_activate_managed_receipted(p_user uuid,p_binding uuid,p_checkout text,p_payment text,p_membership text,p_plan text,p_starts timestamptz,p_ends timestamptz,p_paid timestamptz,p_subtotal bigint,p_total bigint,p_renewal boolean)
returns uuid language plpgsql security invoker set search_path='' as $$
declare t uuid;
begin
 if p_renewal is null then raise exception 'receipt_activation_invalid';end if;
 if p_renewal then t:=public.business_activate_renewed_term(p_user,p_payment,p_membership,p_plan,p_starts,p_ends,p_paid);
 else t:=public.business_activate_bound_term(p_user,p_binding,p_checkout,p_payment,p_membership,p_plan,p_starts,p_ends,p_paid);end if;
 if public.business_record_service_receipt(t,p_user,p_payment,p_paid,p_subtotal,p_total) is distinct from t then raise exception 'receipt_activation_unconfirmed';end if;
 return t;
end $$;
revoke all on function public.business_activate_managed_receipted(uuid,uuid,text,text,text,text,timestamptz,timestamptz,timestamptz,bigint,bigint,boolean) from public,anon,authenticated;
grant execute on function public.business_activate_managed_receipted(uuid,uuid,text,text,text,text,timestamptz,timestamptz,timestamptz,bigint,bigint,boolean) to service_role;
