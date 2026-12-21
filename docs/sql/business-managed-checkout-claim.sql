-- One unexpired account-bound checkout at a time, including uncertain outcomes.
create function public.business_claim_managed_checkout(p_user uuid,p_id uuid,p_plan text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 if exists(select 1 from public.business_checkout_bindings where user_id=p_user and expires_at>now() and term_id is null) then return false;end if;
 if exists(select 1 from public.business_creative_terms where user_id=p_user and status in ('active','suspended','pending_review') and ends_at>now()) then return false;end if;
 insert into public.business_checkout_bindings(id,user_id,plan_id,checkout_id,expires_at) values(p_id,p_user,p_plan,'pending_'||p_id::text,now()+interval '24 hours');
 return true;
end $$;
revoke all on function public.business_claim_managed_checkout(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.business_claim_managed_checkout(uuid,uuid,text) to service_role;
