-- TEST PROJECT ONLY. Not a production migration or checkout activation.
-- The future caller must first verify the paid Whop payment, confirmed account,
-- payment/checkout binding, membership and reversal journal. No Studio wallet writes.
begin;
create table public.space_subscription_terms (
 payment_id text primary key check(payment_id ~ '^pay_[A-Za-z0-9_-]{3,156}$'),
 membership_id text not null check(membership_id ~ '^mem_[A-Za-z0-9_-]{3,156}$'),
 user_id uuid not null references public.profiles(id),
 plan_id text not null,
 subtotal_cents integer not null check(subtotal_cents>0),
 starts_at timestamptz not null,
 ends_at timestamptz not null check(ends_at>starts_at),
 status text not null default 'active' check(status in ('active','held')),
 unique(membership_id,starts_at)
);
create index space_subscription_terms_user on public.space_subscription_terms(user_id,starts_at);
create table public.space_subscription_grants (
 payment_id text not null references public.space_subscription_terms(payment_id),
 installment integer not null check(installment between 1 and 12),
 available_at timestamptz not null,
 credits integer not null check(credits>0),
 primary key(payment_id,installment)
);
alter table public.space_subscription_terms enable row level security;
alter table public.space_subscription_grants enable row level security;
revoke all on public.space_subscription_terms,public.space_subscription_grants from public,anon,authenticated,service_role;
grant select,insert,update on public.space_subscription_terms to service_role;
grant select,insert on public.space_subscription_grants to service_role;
create function public.space_register_test_term(p_user uuid,p_payment text,p_member text,p_plan text,p_subtotal integer,p_start timestamptz)
returns text language plpgsql security invoker set search_path='' as $$
declare allowance integer; expected integer; installments integer; days integer; prior public.space_subscription_terms%rowtype; term_end timestamptz;
begin
 if p_user is null or p_start is null or not pg_catalog.isfinite(p_start) or p_payment is null or p_member is null then raise exception 'invalid_scope';end if;
 select v.credits,v.cents,v.parts,v.days into allowance,expected,installments,days from (values
 ('plan_PAr3Yz7nATKEt',1500,1900,1,30),('plan_peD4N1UQ7RmVa',1500,17100,12,365),
 ('plan_y7vYdMfDfBhBM',4500,4900,1,30),('plan_SLe1ao3Q5pwdc',4500,44100,12,365),
 ('plan_NCeOF2UDGxCB5',10000,9900,1,30),('plan_K31GT883msa3P',10000,89100,12,365)
 ) as v(plan,credits,cents,parts,days) where v.plan=p_plan;
 if not found or p_subtotal is distinct from expected then raise exception 'plan_or_price_mismatch';end if;
 term_end:=p_start+days*interval '24 hours';
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-membership:'||p_member,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-subscription:'||p_user::text,0));
 select * into prior from public.space_subscription_terms where payment_id=p_payment for update;
 if found then
  if (prior.user_id,prior.membership_id,prior.plan_id,prior.subtotal_cents,prior.starts_at) is distinct from (p_user,p_member,p_plan,p_subtotal,p_start) then raise exception 'payment_conflict';end if;
  return 'already_registered';
 end if;
 if exists(select 1 from public.space_subscription_terms t where t.membership_id=p_member and t.user_id<>p_user) then raise exception 'membership_conflict';end if;
 if exists(select 1 from public.space_subscription_terms t where t.user_id=p_user and t.starts_at<term_end and p_start<t.ends_at) then raise exception 'overlapping_term';end if;
 insert into public.space_subscription_terms(payment_id,membership_id,user_id,plan_id,subtotal_cents,starts_at,ends_at) values(p_payment,p_member,p_user,p_plan,p_subtotal,p_start,term_end);
 insert into public.space_subscription_grants(payment_id,installment,available_at,credits)
 select p_payment,i,p_start+(i-1)*interval '720 hours',allowance from pg_catalog.generate_series(1,installments) i;
 return 'registered';
end $$;
create function public.space_test_term_granted(p_user uuid,p_as_of timestamptz)
returns bigint language sql security invoker set search_path='' as $$
 select coalesce(sum(g.credits),0) from public.space_subscription_terms t join public.space_subscription_grants g using(payment_id)
 where t.user_id=p_user and t.status='active' and t.starts_at<=p_as_of and p_as_of<t.ends_at and g.available_at<=p_as_of
$$;
revoke all on function public.space_register_test_term(uuid,text,text,text,integer,timestamptz),public.space_test_term_granted(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.space_register_test_term(uuid,text,text,text,integer,timestamptz),public.space_test_term_granted(uuid,timestamptz) to service_role;
commit;
