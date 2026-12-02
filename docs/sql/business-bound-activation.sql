
-- Test-only, server-created checkout binding. Caller must independently verify Whop metadata.
create table public.business_checkout_bindings (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id),
 plan_id text not null check(plan_id in ('plan_bJ3pFDg6K49hY','plan_26ATQkVSUlenu','plan_gtHrUr81qwIy2','plan_me0Rc49BWjCim','plan_YegZdmjoyZN1v')),
 checkout_id text not null unique check(checkout_id ~ '^[A-Za-z0-9_-]{8,160}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 payment_id text unique,
 membership_id text,
 term_id uuid unique references public.business_creative_terms(id),
 check(expires_at>created_at and expires_at<=created_at+interval '24 hours'),
 check((payment_id is null)=(term_id is null) and (membership_id is null)=(term_id is null))
);
alter table public.business_checkout_bindings enable row level security;
revoke all on public.business_checkout_bindings from public,anon,authenticated;
grant select,insert,update on public.business_checkout_bindings to service_role;
create function public.business_activate_bound_term(p_user uuid,p_binding uuid,p_checkout text,p_payment text,p_membership text,p_plan text,p_starts timestamptz,p_ends timestamptz,p_paid timestamptz)
returns uuid language plpgsql security invoker set search_path='' as $$
declare b public.business_checkout_bindings%rowtype; result uuid;
begin
 if p_user is null or p_binding is null or p_checkout is null or p_payment is null or p_membership is null or p_plan is null or p_starts is null or p_ends is null or p_paid is null then raise exception 'checkout_binding_unverified';end if;
 -- Preserve same lock order as existing atomic activation.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-payment:'||p_payment,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('creative-membership:'||p_membership,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into b from public.business_checkout_bindings where id=p_binding and user_id=p_user for update;
 if not found or b.checkout_id<>p_checkout or b.plan_id<>p_plan or p_paid<b.created_at or p_paid>=b.expires_at or p_paid>now() or p_paid<p_starts or p_paid>=p_ends then raise exception 'checkout_binding_unverified';end if;
 if not public.business_payment_journal_clear(p_payment,p_membership) then raise exception 'business_payment_journal_review_required';end if;
 if b.term_id is not null and (b.payment_id<>p_payment or b.membership_id<>p_membership) then raise exception 'checkout_binding_consumed';end if;
 result:=public.business_activate_verified_term(p_user,p_payment,p_membership,p_plan,p_starts,p_ends);
 if b.term_id is not null and b.term_id<>result then raise exception 'checkout_binding_conflict';end if;
 update public.business_checkout_bindings set term_id=result,payment_id=p_payment,membership_id=p_membership where id=b.id;
 return result;
end $$;
revoke all on function public.business_activate_bound_term(uuid,uuid,text,text,text,text,timestamptz,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.business_activate_bound_term(uuid,uuid,text,text,text,text,timestamptz,timestamptz,timestamptz) to service_role;
