-- Managed extra production: a separately priced order, never Studio credits or recurring membership.
alter table public.business_service_orders add column purchase_type text not null default 'included' check(purchase_type in ('included','extra'));
create table public.business_service_addons(
 order_id uuid primary key references public.business_service_orders(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 state text not null default 'requested' check(state in ('requested','quoted','checkout_pending','paid','review','cancelled')),
 cents integer check(cents between 100 and 250000),
 plan_id text check(plan_id is null or plan_id ~ '^plan_[A-Za-z0-9]{5,100}$'),
 product_id text check(product_id is null or product_id ~ '^prod_[A-Za-z0-9]{5,100}$'),
 quote_expires_at timestamptz,
 checkout_claimed_at timestamptz,
 checkout_id text unique,
 payment_id text unique,
 total_cents integer check(total_cents>=cents),
 paid_at timestamptz,
 version integer not null default 1 check(version>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((plan_id is null)=(product_id is null)),
 check((payment_id is null)=(paid_at is null) and (payment_id is null)=(total_cents is null)),
 check(state<>'paid' or (payment_id is not null and checkout_id like 'ch_%' and cents is not null))
);
create index business_service_addons_owner_idx on public.business_service_addons(user_id,state,created_at);
alter table public.business_service_addons enable row level security;
revoke all on public.business_service_addons from public,anon,authenticated;
grant select,insert,update on public.business_service_addons to service_role;
create function public.business_submit_extra_order(p_user uuid,p_id uuid,p_brand text,p_title text,p_brief text,p_reference text,p_images integer,p_videos integer,p_seconds integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into o from public.business_service_orders where id=p_id;
 if found then
  if o.purchase_type<>'extra' or o.user_id<>p_user or o.brand_name<>p_brand or o.title<>p_title or o.brief<>p_brief or o.reference_url<>p_reference or o.images<>p_images or o.videos<>p_videos or o.seconds<>p_seconds or not exists(select 1 from public.business_service_addons where order_id=p_id and user_id=p_user) then raise exception 'service_request_conflict';end if;
  return p_id;
 end if;
 if (select count(*) from public.business_service_orders where user_id=p_user and state='submitted')>=10 then raise exception 'service_request_limit';end if;
 insert into public.business_service_orders(id,user_id,brand_name,title,brief,reference_url,images,videos,seconds,purchase_type) values(p_id,p_user,p_brand,p_title,p_brief,p_reference,p_images,p_videos,p_seconds,'extra');
 insert into public.business_service_addons(order_id,user_id) values(p_id,p_user);
 return p_id;
end $$;
create function public.business_quote_extra_order(p_id uuid,p_version integer,p_cents integer,p_plan text,p_product text,p_due date,p_note text)
returns text language plpgsql security invoker set search_path='' as $$
declare a public.business_service_addons%rowtype;o public.business_service_orders%rowtype;u uuid;
begin
 select user_id into u from public.business_service_addons where order_id=p_id;
 if not found then raise exception 'addon_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 select * into a from public.business_service_addons where order_id=p_id for update;
 select * into o from public.business_service_orders where id=p_id and user_id=u for update;
 if a.state not in ('requested','quoted') or a.version<>p_version or o.state<>'submitted' or p_cents not between 100 and 250000 or p_due is null or p_due<current_date+1 or p_note is null or length(p_note)>2000 then raise exception 'addon_quote_invalid';end if;
 if (p_plan is null)<>(p_product is null) or p_plan in ('plan_bJ3pFDg6K49hY','plan_26ATQkVSUlenu','plan_gtHrUr81qwIy2','plan_me0Rc49BWjCim','plan_YegZdmjoyZN1v','plan_3Dnq4mZwKxMqP') or p_product in ('prod_BrcoF5zNkFCrC','prod_7dR0U8CthYwDg','prod_YYfWWkuq4Yb2W') then raise exception 'addon_plan_invalid';end if;
 update public.business_service_addons set state='quoted',cents=p_cents,plan_id=p_plan,product_id=p_product,quote_expires_at=least(now()+interval '7 days',p_due::timestamptz),version=version+1,updated_at=now() where order_id=p_id;
 update public.business_service_orders set due_at=p_due,customer_note=p_note,revision=revision+1,updated_at=now() where id=p_id;
 return 'quoted';
end $$;
create function public.business_claim_extra_checkout(p_user uuid,p_id uuid,p_version integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 update public.business_service_addons a set state='checkout_pending',checkout_id='pending_'||a.order_id::text,checkout_claimed_at=now(),updated_at=now()
 where a.order_id=p_id and a.user_id=p_user and a.version=p_version and a.state='quoted' and a.cents is not null and a.plan_id is not null and a.product_id is not null and a.quote_expires_at>now() and exists(select 1 from public.business_service_orders o where o.id=p_id and o.user_id=p_user and o.state='submitted' and o.purchase_type='extra');
 get diagnostics n=row_count;return n=1;
end $$;
create function public.business_extra_payment_clear(p_payment text,p_order uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce(p_payment ~ '^pay_[A-Za-z0-9_-]+$' and exists(select 1 from public.payment_provider_events e where e.provider='whop' and e.event_type='payment.succeeded' and e.payload->>'creativeService'='true' and e.payload->>'addonOrderId'=p_order::text and e.payload->>'paymentId'=p_payment) and not exists(select 1 from public.payment_provider_events e where e.provider='whop' and ((e.event_type='credit_reversal_review' and (e.payload->>'originalPaymentId'=p_payment or nullif(e.payload->>'originalPaymentId','') is null)) or (e.payload->>'creativeService'='true' and e.event_type in ('refund.created','dispute.created','payment.failed') and (e.payload->>'paymentId'=p_payment or e.payload->>'addonOrderId'=p_order::text or (nullif(e.payload->>'paymentId','') is null and nullif(e.payload->>'membershipId','') is null))))),false);
$$;
create function public.business_activate_extra_order(p_user uuid,p_id uuid,p_checkout text,p_plan text,p_product text,p_payment text,p_subtotal integer,p_total integer,p_paid timestamptz)
returns text language plpgsql security invoker set search_path='' as $$
declare a public.business_service_addons%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-payment:'||p_payment,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into a from public.business_service_addons where order_id=p_id and user_id=p_user for update;
 if not found or a.checkout_id is distinct from p_checkout or p_checkout !~ '^ch_[A-Za-z0-9_-]+$' or a.plan_id is distinct from p_plan or a.product_id is distinct from p_product or a.cents is distinct from p_subtotal or p_total is null or p_total<p_subtotal or p_paid is null or p_paid<a.checkout_claimed_at or p_paid>=a.quote_expires_at or p_paid>now() or not public.business_extra_payment_clear(p_payment,p_id) then raise exception 'addon_payment_unverified';end if;
 if a.state='paid' and a.payment_id=p_payment and a.total_cents=p_total and a.paid_at=p_paid then return 'paid';end if;
 if a.state<>'checkout_pending' or exists(select 1 from public.business_creative_terms where payment_id=p_payment) or not exists(select 1 from public.business_service_orders where id=p_id and user_id=p_user and purchase_type='extra' and state='submitted') then raise exception 'addon_state_invalid';end if;
 update public.business_service_addons set state='paid',payment_id=p_payment,total_cents=p_total,paid_at=p_paid,updated_at=now() where order_id=p_id;
 return 'paid';
end $$;
create function public.business_hold_extra_payment(p_payment text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 update public.business_service_addons a set state='review',updated_at=now() where a.payment_id=p_payment and a.state='paid' and not public.business_extra_payment_clear(a.payment_id,a.order_id);
 get diagnostics n=row_count;return n;
end $$;
revoke all on function public.business_submit_extra_order(uuid,uuid,text,text,text,text,integer,integer,integer),public.business_quote_extra_order(uuid,integer,integer,text,text,date,text),public.business_claim_extra_checkout(uuid,uuid,integer),public.business_extra_payment_clear(text,uuid),public.business_activate_extra_order(uuid,uuid,text,text,text,text,integer,integer,timestamptz),public.business_hold_extra_payment(text) from public,anon,authenticated;
grant execute on function public.business_submit_extra_order(uuid,uuid,text,text,text,text,integer,integer,integer),public.business_quote_extra_order(uuid,integer,integer,text,text,date,text),public.business_claim_extra_checkout(uuid,uuid,integer),public.business_extra_payment_clear(text,uuid),public.business_activate_extra_order(uuid,uuid,text,text,text,text,integer,integer,timestamptz),public.business_hold_extra_payment(text) to service_role;

create or replace function public.business_submit_service_order(p_user uuid,p_id uuid,p_brand text,p_title text,p_brief text,p_reference text,p_images integer,p_videos integer,p_seconds integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into o from public.business_service_orders where id=p_id;
 if found then
  if o.purchase_type<>'included' or o.user_id<>p_user or o.brand_name<>p_brand or o.title<>p_title or o.brief<>p_brief or o.reference_url<>p_reference or o.images<>p_images or o.videos<>p_videos or o.seconds<>p_seconds then raise exception 'service_request_conflict';end if;
  return o.id;
 end if;
 if (select count(*) from public.business_service_orders where user_id=p_user and state='submitted')>=10 then raise exception 'service_request_limit';end if;
 insert into public.business_service_orders(id,user_id,brand_name,title,brief,reference_url,images,videos,seconds) values(p_id,p_user,p_brand,p_title,p_brief,p_reference,p_images,p_videos,p_seconds);
 return p_id;
end $$;

create or replace function public.business_review_service_order(p_id uuid,p_revision integer,p_action text,p_due date,p_note text)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;t public.business_creative_terms%rowtype; r uuid; next_state text; owner_id uuid;
begin
 select user_id into owner_id from public.business_service_orders where id=p_id;
 if not found then raise exception 'service_order_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,0));
 select * into o from public.business_service_orders where id=p_id for update;
 if o.revision<>p_revision then raise exception 'service_revision_conflict';end if;
 if p_note is null or length(p_note)>2000 then raise exception 'service_note_invalid';end if;
 if o.purchase_type='extra' and p_action in ('start','review','rework') and not exists(select 1 from public.business_service_addons a where a.order_id=o.id and a.state='paid' and public.business_extra_payment_clear(a.payment_id,o.id)) then raise exception 'addon_payment_required';end if;
 if p_action='accept' and o.state='submitted' then
  if p_due is null or p_due<current_date then raise exception 'service_due_invalid';end if;
  if o.purchase_type='extra' then
   if not exists(select 1 from public.business_service_addons a where a.order_id=o.id and a.user_id=o.user_id and a.state='paid' and public.business_extra_payment_clear(a.payment_id,o.id)) then raise exception 'addon_payment_required';end if;
   update public.business_service_orders set due_at=p_due where id=o.id;
  else
  if (select count(*) from public.business_creative_terms where user_id=o.user_id and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'service_paid_term_required';end if;
  select * into t from public.business_creative_terms where user_id=o.user_id and status='active' and starts_at<=now() and ends_at>now() for update;
  if not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_payment_review_required';end if;
  if o.videos>0 and (o.seconds<o.videos*(case t.package_id when 'starter' then 5 when 'growth' then 10 else 15 end) or o.seconds>o.videos*(case t.package_id when 'starter' then 10 when 'growth' then 15 else 30 end)) then raise exception 'service_video_duration_invalid';end if;
  r:=public.business_reserve_creative(o.user_id,t.id,'manual-service:'||o.id::text,o.images,o.videos,o.seconds);
  update public.business_service_orders set term_id=t.id,reservation_id=r,due_at=p_due where id=o.id;
  end if;
  next_state:='accepted';
 elsif p_action='start' and o.state='accepted' then next_state:='in_production';
 elsif p_action='review' and o.state='in_production' then next_state:='quality_review';
 elsif p_action='rework' and o.state='quality_review' then next_state:='in_production';
 elsif p_action='cancel' and o.state in ('submitted','accepted','in_production','quality_review') then
  if o.purchase_type='extra' then
   if exists(select 1 from public.business_service_addons a where a.order_id=o.id and a.state in ('checkout_pending','paid','review')) then raise exception 'addon_refund_review_required';end if;
   update public.business_service_addons set state='cancelled',updated_at=now() where order_id=o.id;
  end if;
  if o.reservation_id is not null then perform public.business_settle_creative(o.user_id,o.reservation_id,false);end if;
  next_state:='cancelled';
 else raise exception 'service_transition_invalid';
 end if;
 update public.business_service_orders set state=next_state,customer_note=p_note,revision=revision+1,updated_at=now() where id=o.id;
 return next_state;
end $$;

create or replace function public.business_finalize_service_delivery(p_id uuid,p_revision integer,p_path text,p_bytes bigint,p_note text)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;t public.business_creative_terms%rowtype;owner_id uuid;
begin
 select user_id into owner_id from public.business_service_orders where id=p_id;
 if not found then raise exception 'service_order_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,0));
 select * into o from public.business_service_orders where id=p_id for update;
 if o.state='delivered' and o.delivery_path=p_path and o.delivery_bytes=p_bytes then return 'delivered';end if;
 if o.state<>'quality_review' or o.revision<>p_revision or (o.purchase_type='included' and o.reservation_id is null) then raise exception 'service_delivery_state_invalid';end if;
 if p_path is null or p_path !~ ('^'||o.id::text||'/[0-9a-f-]{36}\.zip$') or p_bytes is null or p_bytes not between 1 and 52428800 or p_note is null or length(p_note)>2000 then raise exception 'service_delivery_invalid';end if;
 if o.purchase_type='extra' then
  if not exists(select 1 from public.business_service_addons a where a.order_id=o.id and a.user_id=o.user_id and a.state='paid' and public.business_extra_payment_clear(a.payment_id,o.id)) then raise exception 'addon_payment_required';end if;
 else
 select * into t from public.business_creative_terms where id=o.term_id and user_id=o.user_id for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() or not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_payment_review_required';end if;
 end if;
 if not exists(select 1 from storage.buckets b where b.id='business-managed-deliveries-private' and b.public=false and b.file_size_limit=52428800 and b.allowed_mime_types=array['application/zip']::text[]) then raise exception 'service_private_bucket_required';end if;
 if not exists(select 1 from storage.objects s where s.bucket_id='business-managed-deliveries-private' and s.name=p_path and s.metadata->>'mimetype'='application/zip' and s.metadata->>'size'=p_bytes::text) then raise exception 'service_file_unverified';end if;
 if o.purchase_type='included' then
 if not exists(select 1 from public.business_creative_reservations r where r.id=o.reservation_id and r.user_id=o.user_id and r.status='reserved') then raise exception 'service_reservation_required';end if;
 perform public.business_settle_creative(o.user_id,o.reservation_id,true);
 end if;
 update public.business_service_orders set state='delivered',delivery_path=p_path,delivery_bytes=p_bytes,delivered_at=now(),customer_note=p_note,revision=revision+1,updated_at=now() where id=o.id;
 return 'delivered';
end $$;


create or replace function public.business_service_download_candidate(p_user uuid,p_id uuid)
returns text language sql stable security invoker set search_path='' as $$
 select o.delivery_path from public.business_service_orders o
 join storage.objects s on s.bucket_id='business-managed-deliveries-private' and s.name=o.delivery_path
 join storage.buckets b on b.id=s.bucket_id
 where o.id=p_id and o.user_id=p_user and o.state in ('delivered','revision_requested') and b.public=false and s.metadata->>'mimetype'='application/zip' and s.metadata->>'size'=o.delivery_bytes::text and (
 (o.purchase_type='included' and exists(select 1 from public.business_creative_terms t join public.business_creative_reservations r on r.id=o.reservation_id and r.user_id=o.user_id where t.id=o.term_id and t.user_id=o.user_id and t.status='active' and t.starts_at<=now() and t.ends_at>now() and r.status='consumed' and public.business_payment_journal_clear(t.payment_id,t.membership_id)))
 or (o.purchase_type='extra' and exists(select 1 from public.business_service_addons a where a.order_id=o.id and a.user_id=o.user_id and a.state='paid' and public.business_extra_payment_clear(a.payment_id,o.id)))
 );
$$;
