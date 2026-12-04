-- Extend existing six-plan activation and retain first-payment binding for renewals.
alter table public.business_checkout_bindings drop constraint business_checkout_bindings_plan_id_check;
alter table public.business_checkout_bindings add constraint business_checkout_bindings_plan_id_check check(plan_id in ('plan_bJ3pFDg6K49hY','plan_26ATQkVSUlenu','plan_gtHrUr81qwIy2','plan_me0Rc49BWjCim','plan_YegZdmjoyZN1v','plan_3Dnq4mZwKxMqP'));
create unique index business_checkout_membership_bound_idx on public.business_checkout_bindings(membership_id) where membership_id is not null;

-- Server-only atomic activation primitive. Caller must verify provider payment and membership term first.
-- Never expose to clients or use as a checkout/production endpoint.
create or replace function public.business_activate_verified_term(
 p_user uuid,p_payment text,p_membership text,p_plan text,p_starts timestamptz,p_ends timestamptz
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
 existing public.business_creative_terms%rowtype;
 package text; bill text; img integer; vid integer; secs integer; new_id uuid;
begin
 if p_user is null or p_payment is null or p_membership is null or p_starts is null or p_ends is null
 or p_payment !~ '^pay_[A-Za-z0-9_-]{3,156}$' or p_membership !~ '^mem_[A-Za-z0-9_-]{3,156}$'
 or p_starts>now() or p_ends<=now() then raise exception 'invalid_verified_term'; end if;
 case p_plan
 when 'plan_bJ3pFDg6K49hY' then package:='starter';bill:='monthly';img:=10;vid:=5;secs:=50;
 when 'plan_26ATQkVSUlenu' then package:='starter';bill:='annual';img:=10;vid:=5;secs:=50;
 when 'plan_gtHrUr81qwIy2' then package:='growth';bill:='monthly';img:=20;vid:=10;secs:=150;
 when 'plan_me0Rc49BWjCim' then package:='growth';bill:='annual';img:=20;vid:=10;secs:=150;
 when 'plan_YegZdmjoyZN1v' then package:='premium';bill:='monthly';img:=40;vid:=20;secs:=600;
 when 'plan_3Dnq4mZwKxMqP' then package:='premium';bill:='annual';img:=40;vid:=20;secs:=600;
 else raise exception 'creative_plan_unmapped';
 end case;
 if p_ends<>p_starts+(case bill when 'annual' then 8760 else 720 end)*interval '1 hour' then raise exception 'invalid_verified_term'; end if;
 -- Serialize the user and membership identity, and payment identity across all users.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-payment:'||p_payment,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-membership:'||p_membership,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into existing from public.business_creative_terms where payment_id=p_payment for update;
 if found then
  if existing.user_id<>p_user or existing.membership_id<>p_membership or existing.plan_id<>p_plan
   or existing.starts_at<>p_starts or existing.ends_at<>p_ends then raise exception 'creative_payment_conflict';end if;
  if existing.status<>'active' then raise exception 'creative_term_review_required';end if;
  return existing.id;
 end if;
 if exists(select 1 from public.business_creative_terms where membership_id=p_membership and user_id<>p_user) then raise exception 'creative_membership_owner_conflict';end if;
 if exists(select 1 from public.business_creative_terms where user_id=p_user and status in ('active','suspended','pending_review') and starts_at<p_ends and ends_at>p_starts) then raise exception 'creative_term_overlap';end if;
 insert into public.business_creative_terms(user_id,payment_id,membership_id,plan_id,package_id,billing,status,starts_at,ends_at,images_limit,videos_limit,seconds_limit)
 values(p_user,p_payment,p_membership,p_plan,package,bill,'active',p_starts,p_ends,img,vid,secs) returning id into new_id;
 return new_id;
end $$;
revoke all on function public.business_activate_verified_term(uuid,text,text,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.business_activate_verified_term(uuid,text,text,text,timestamptz,timestamptz) to service_role;

create function public.business_activate_renewed_term(p_user uuid,p_payment text,p_membership text,p_plan text,p_starts timestamptz,p_ends timestamptz,p_paid timestamptz)
returns uuid language plpgsql security invoker set search_path='' as $$
declare b public.business_checkout_bindings%rowtype; prior public.business_creative_terms%rowtype; existing public.business_creative_terms%rowtype;
begin
 if p_user is null or p_payment is null or p_membership is null or p_plan is null or p_starts is null or p_ends is null or p_paid is null or p_paid>now() or p_paid<p_starts or p_paid>=p_ends then raise exception 'renewal_evidence_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-payment:'||p_payment,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-membership:'||p_membership,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into b from public.business_checkout_bindings where user_id=p_user and membership_id=p_membership and plan_id=p_plan and term_id is not null for update;
 if not found or b.payment_id=p_payment then raise exception 'renewal_binding_missing';end if;
 if not public.business_payment_journal_clear(p_payment,p_membership) then raise exception 'business_payment_journal_review_required';end if;
 select * into existing from public.business_creative_terms where payment_id=p_payment;
 if found then return public.business_activate_verified_term(p_user,p_payment,p_membership,p_plan,p_starts,p_ends);end if;
 select * into prior from public.business_creative_terms where user_id=p_user and membership_id=p_membership order by ends_at desc limit 1 for update;
 if not found or prior.plan_id<>p_plan or prior.status<>'active' or prior.ends_at<>p_starts then raise exception 'renewal_period_review_required';end if;
 return public.business_activate_verified_term(p_user,p_payment,p_membership,p_plan,p_starts,p_ends);
end $$;
revoke all on function public.business_activate_renewed_term(uuid,text,text,text,timestamptz,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.business_activate_renewed_term(uuid,text,text,text,timestamptz,timestamptz,timestamptz) to service_role;

-- Apply only specific, journaled adverse events to Business subscriptions, never wallet credits.
create function public.business_hold_adverse_term(p_event_id text,p_event text,p_payment text,p_membership text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if p_event not in ('refund.created','dispute.created','payment.failed','membership.deactivated') or not exists(select 1 from public.payment_provider_events e where e.provider='whop' and e.event_id=p_event_id and e.event_type=p_event and e.payload->>'creativeService'='true' and coalesce(e.payload->>'paymentId','')=coalesce(p_payment,'') and coalesce(e.payload->>'membershipId','')=coalesce(p_membership,'')) then raise exception 'adverse_event_unverified';end if;
 if coalesce(p_payment,'')='' and coalesce(p_membership,'')='' then return 0;end if;
 update public.business_creative_terms t set status='suspended'
 where t.status='active' and ((p_event in ('refund.created','dispute.created') and t.payment_id=p_payment) or (p_event='membership.deactivated' and t.membership_id=p_membership and t.ends_at>now()) or (p_event='payment.failed' and t.payment_id=p_payment));
 get diagnostics n=row_count;return n;
end $$;
revoke all on function public.business_hold_adverse_term(text,text,text,text) from public,anon,authenticated;
grant execute on function public.business_hold_adverse_term(text,text,text,text) to service_role;
