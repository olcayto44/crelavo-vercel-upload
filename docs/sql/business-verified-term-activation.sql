
-- Server-only atomic activation primitive. Caller must verify provider payment and membership term first.
-- Never expose to clients or use as a checkout/production endpoint.
create function public.business_activate_verified_term(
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
