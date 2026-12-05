-- Durable customer notification outbox; no email send is performed by the database.
create table public.business_service_notices (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 event_key text not null unique check(length(event_key) between 1 and 200),
 kind text not null check(kind in ('subscription_active','subscription_review','order_accepted','order_started','order_quality','order_delivered','order_cancelled','revision_started','revision_delivered','revision_rejected','team_message')),
 state text not null default 'pending' check(state in ('pending','sending','sent','review')),
 created_at timestamptz not null default now(),
 claimed_at timestamptz,
 sent_at timestamptz,
 provider_id text,
 check((state='sent')=(sent_at is not null and provider_id is not null))
);
create index business_service_notices_state_idx on public.business_service_notices(user_id,state,created_at);
alter table public.business_service_notices enable row level security;
revoke all on public.business_service_notices from public,anon,authenticated;
grant select,insert,update on public.business_service_notices to service_role;
create function public.business_queue_service_notice()
returns trigger language plpgsql security invoker set search_path='' as $$
declare k text; e text; u uuid;
begin
 u:=new.user_id;
 if tg_table_name='business_creative_terms' then
  if tg_op='INSERT' and new.status='active' then k:='subscription_active';e:='term:'||new.id::text||':active';
  elsif tg_op='UPDATE' and new.status<>old.status and new.status in ('suspended','revoked') then k:='subscription_review';e:='term:'||new.id::text||':'||new.status;end if;
 elsif tg_table_name='business_service_orders' and tg_op='UPDATE' then
  if new.state<>old.state then
   k:=case new.state when 'accepted' then 'order_accepted' when 'in_production' then 'order_started' when 'quality_review' then 'order_quality' when 'delivered' then case when old.state='quality_review' then 'order_delivered' else null end when 'cancelled' then 'order_cancelled' else null end;
   e:='order:'||new.id::text||':'||new.revision::text;
  end if;
 elsif tg_table_name='business_service_revisions' and tg_op='UPDATE' then
  if new.state<>old.state then
   k:=case new.state when 'in_production' then 'revision_started' when 'delivered' then 'revision_delivered' when 'rejected' then 'revision_rejected' else null end;
   e:='revision:'||new.id::text||':'||new.version::text;
  end if;
 elsif tg_table_name='business_service_messages' and tg_op='INSERT' and new.sender='team' then k:='team_message';e:='message:'||new.id::text;
 end if;
 if k is not null then insert into public.business_service_notices(user_id,event_key,kind) values(u,e,k) on conflict(event_key) do nothing;end if;
 return new;
end $$;
revoke all on function public.business_queue_service_notice() from public,anon,authenticated;
grant execute on function public.business_queue_service_notice() to service_role;
create trigger business_notice_term after insert or update of status on public.business_creative_terms for each row execute function public.business_queue_service_notice();
create trigger business_notice_order after update of state on public.business_service_orders for each row execute function public.business_queue_service_notice();
create trigger business_notice_revision after update of state on public.business_service_revisions for each row execute function public.business_queue_service_notice();
create trigger business_notice_message after insert on public.business_service_messages for each row execute function public.business_queue_service_notice();

-- Actual provider payment evidence, not an estimate or net-settlement claim.
create table public.business_service_receipts (
 term_id uuid primary key references public.business_creative_terms(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 payment_id text not null unique,
 paid_at timestamptz not null,
 subtotal_cents bigint not null check(subtotal_cents>0),
 total_cents bigint not null check(total_cents>=subtotal_cents),
 created_at timestamptz not null default now()
);
create index business_service_receipts_date_idx on public.business_service_receipts(paid_at,user_id);
alter table public.business_service_receipts enable row level security;
revoke all on public.business_service_receipts from public,anon,authenticated;
grant select,insert on public.business_service_receipts to service_role;
create function public.business_record_service_receipt(p_term uuid,p_user uuid,p_payment text,p_paid timestamptz,p_subtotal bigint,p_total bigint)
returns uuid language plpgsql security invoker set search_path='' as $$
declare t public.business_creative_terms%rowtype;r public.business_service_receipts%rowtype;expected bigint;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-payment:'||p_payment,0));
 select * into t from public.business_creative_terms where id=p_term and user_id=p_user and payment_id=p_payment;
 if not found or t.status<>'active' or p_paid is null or p_paid<t.starts_at or p_paid>=t.ends_at or p_paid>now() or not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_receipt_evidence_invalid';end if;
 expected:=case t.plan_id when 'plan_bJ3pFDg6K49hY' then 9900 when 'plan_26ATQkVSUlenu' then 95040 when 'plan_gtHrUr81qwIy2' then 19900 when 'plan_me0Rc49BWjCim' then 191040 when 'plan_YegZdmjoyZN1v' then 34900 when 'plan_3Dnq4mZwKxMqP' then 250000 else null end;
 if expected is null or p_subtotal is distinct from expected or p_total is null or p_total<p_subtotal then raise exception 'service_receipt_price_invalid';end if;
 select * into r from public.business_service_receipts where term_id=p_term;
 if found then if r.user_id<>p_user or r.payment_id<>p_payment or r.paid_at<>p_paid or r.subtotal_cents<>p_subtotal or r.total_cents<>p_total then raise exception 'service_receipt_conflict';end if;return r.term_id;end if;
 insert into public.business_service_receipts(term_id,user_id,payment_id,paid_at,subtotal_cents,total_cents) values(p_term,p_user,p_payment,p_paid,p_subtotal,p_total);
 return p_term;
end $$;
revoke all on function public.business_record_service_receipt(uuid,uuid,text,timestamptz,bigint,bigint) from public,anon,authenticated;
grant execute on function public.business_record_service_receipt(uuid,uuid,text,timestamptz,bigint,bigint) to service_role;

-- Owner server calls this with UTC range boundaries. Amounts are gross verified subtotal and
-- recorded expenses, never net settlement or profit. Suspended/reversed payments are flagged separately.
create function public.business_service_finance_report(p_start timestamptz,p_end timestamptz)
returns jsonb language sql stable security invoker set search_path='' as $$
 with receipts as (
 select r.user_id,count(*) as payments,coalesce(sum(r.subtotal_cents),0) as subtotal,
 coalesce(sum(r.total_cents-r.subtotal_cents),0) as tax,
 coalesce(sum(r.subtotal_cents) filter(where t.status in ('suspended','revoked') or not public.business_payment_journal_clear(t.payment_id,t.membership_id)),0) as under_review
 from public.business_service_receipts r join public.business_creative_terms t on t.id=r.term_id and t.user_id=r.user_id
 where r.paid_at>=p_start and r.paid_at<p_end group by r.user_id
 ), expenses as (
 select o.user_id,coalesce(sum(e.cents),0) as cents
 from public.business_service_expenses e join public.business_service_orders o on o.id=e.order_id
 where e.incurred_on>=(p_start at time zone 'UTC')::date and e.incurred_on<(p_end at time zone 'UTC')::date group by o.user_id
 ), accounts as (
 select coalesce(r.user_id,e.user_id) as user_id,coalesce(r.payments,0) as payments,
 coalesce(r.subtotal,0) as subtotal_cents,coalesce(r.tax,0) as tax_cents,
 coalesce(r.under_review,0) as under_review_cents,coalesce(e.cents,0) as expense_cents
 from receipts r full join expenses e on e.user_id=r.user_id
 )
 select jsonb_build_object('payments',coalesce(sum(payments),0),'subtotal_cents',coalesce(sum(subtotal_cents),0),'tax_cents',coalesce(sum(tax_cents),0),'under_review_cents',coalesce(sum(under_review_cents),0),'expense_cents',coalesce(sum(expense_cents),0),'accounts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.subtotal_cents desc,a.user_id),'[]'::jsonb) from (select * from accounts order by subtotal_cents desc,user_id limit 100) a),'account_count',count(*)) from accounts;
$$;
revoke all on function public.business_service_finance_report(timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.business_service_finance_report(timestamptz,timestamptz) to service_role;
