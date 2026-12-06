-- Isolated candidate. No provider actions. Caller must verify ended membership.
create function public.studio_whop_expire_subscription(p_user uuid,p_membership text,p_expected_updated_at timestamptz)
returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare w public.credit_balances%rowtype; e public.credit_events%rowtype; expired integer; tied integer;
begin
 if p_user is null or coalesce(p_membership,'') !~ '^mem_[A-Za-z0-9_-]{3,156}$' or p_expected_updated_at is null then return 'review_required';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.updated_at is distinct from p_expected_updated_at or w.reserved<>0 or w.balance<0 or least(w.current_subscription_credits,w.rolled_over_credits,w.topup_credits,w.bonus_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.topup_credits+w.bonus_credits then return 'review_required';end if;
 if w.billing_cycle_ends_at is null or w.billing_cycle_ends_at>now() then return 'term_not_ended';end if;
 select * into e from public.credit_events where user_id=p_user and type='purchase' and (('billing=monthly'=any(string_to_array(note,' | '))) or ('billing=yearly'=any(string_to_array(note,' | ')))) order by created_at desc,id desc limit 1;
 if not found or not coalesce(('membership='||p_membership)=any(string_to_array(e.note,' | ')),false) or not coalesce(('package='||w.active_subscription_package)=any(string_to_array(e.note,' | ')),false) or not coalesce(('billing='||w.active_subscription_billing)=any(string_to_array(e.note,' | ')),false) then return 'review_required';end if;
 select count(*) into tied from public.credit_events where user_id=p_user and type='purchase' and created_at=e.created_at and (('billing=monthly'=any(string_to_array(note,' | '))) or ('billing=yearly'=any(string_to_array(note,' | '))));
 if tied<>1 then return 'review_required';end if;
 if w.subscription_status='cancelled' and w.current_subscription_credits=0 and w.rolled_over_credits=0 then return 'already_expired';end if;
 expired=w.current_subscription_credits+w.rolled_over_credits;
 update public.credit_balances set balance=topup_credits+bonus_credits,current_subscription_credits=0,rolled_over_credits=0,subscription_status='cancelled',updated_at=now() where user_id=p_user;
 if expired>0 then insert into public.credit_events(user_id,type,amount,note) values(p_user,'adjustment',-expired,'whop:membership_expired:'||p_membership||' | purchase='||e.id::text);end if;
 return 'expired';
end $$;
revoke all on function public.studio_whop_expire_subscription(uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.studio_whop_expire_subscription(uuid,text,timestamptz) to service_role;
