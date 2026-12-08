begin;

create or replace function public.studio_admin_adjust_credits(p_user uuid,p_amount integer,p_note text)
returns jsonb language plpgsql set search_path='' as $$
declare w public.credit_balances%rowtype; n integer; k integer; rr integer; cc integer; bb integer; tt integer;
begin
 if p_user is null or p_amount is null or p_amount=0 or p_amount not between -100000000 and 100000000 or length(coalesce(p_note,''))>4000 then raise exception 'admin_credit_invalid';end if;
 insert into public.credit_balances(user_id) values(p_user) on conflict(user_id) do nothing;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or least(w.balance,w.reserved,w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<w.reserved or w.balance::bigint<>w.rolled_over_credits::bigint+w.current_subscription_credits+w.bonus_credits+w.topup_credits then raise exception 'admin_wallet_review';end if;
 if p_amount<0 and -p_amount>w.balance-w.reserved then return jsonb_build_object('state','insufficient','balance',w.balance,'reserved',w.reserved);end if;
 if w.balance::bigint+p_amount>2147483647 then raise exception 'admin_credit_limit';end if;
 rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 if p_amount>0 then bb:=bb+p_amount;
 else n:=-p_amount;
 k:=least(bb,n);bb:=bb-k;n:=n-k;k:=least(rr,n);rr:=rr-k;n:=n-k;k:=least(cc,n);cc:=cc-k;n:=n-k;k:=least(tt,n);tt:=tt-k;n:=n-k;
 if n<>0 then raise exception 'admin_wallet_review';end if;end if;
 update public.credit_balances set balance=balance+p_amount,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user returning * into w;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'adjustment',p_amount,p_note);
 return jsonb_build_object('state','adjusted','balance',w.balance,'reserved',w.reserved,'bonus_credits',w.bonus_credits,'updated_at',w.updated_at);
end $$;
revoke all on function public.studio_admin_adjust_credits(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.studio_admin_adjust_credits(uuid,integer,text) to service_role;
create or replace function public.studio_whop_expire_subscription_credits(p_user uuid,p_membership text,p_product text,p_billing text)
returns jsonb language plpgsql set search_path='' as $$
declare w public.credit_balances%rowtype; s public.subscriptions%rowtype; n integer;
begin
 if p_user is null or p_membership is null or p_membership !~ '^mem_[A-Za-z0-9_-]{3,156}$' or p_product is null or p_billing not in ('monthly','yearly') then return jsonb_build_object('state','membership_review');end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found then return jsonb_build_object('state','no_wallet');end if;
 if w.reserved>0 then return jsonb_build_object('state','active_reservation_review');end if;
 if least(w.balance,w.reserved,w.current_subscription_credits,w.rolled_over_credits,w.topup_credits,w.bonus_credits)<0 or w.balance::bigint<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.topup_credits+w.bonus_credits then return jsonb_build_object('state','wallet_review');end if;
 select * into s from public.subscriptions where provider='whop' and user_id=p_user and membership_id=p_membership for share;
 if not found or s.status not in ('deactivated','cancelled','canceled','expired') or s.current_period_end_at is null or s.current_period_end_at>now() or w.billing_cycle_ends_at is distinct from s.current_period_end_at or w.active_subscription_package is distinct from p_product or w.active_subscription_billing is distinct from p_billing then return jsonb_build_object('state','membership_review');end if;
 if exists(select 1 from public.subscriptions x where x.user_id=p_user and x.provider='whop' and x.membership_id is distinct from p_membership and (x.status not in ('deactivated','cancelled','canceled','expired') or x.current_period_end_at>s.current_period_end_at)) then return jsonb_build_object('state','membership_review');end if;
 n:=w.current_subscription_credits+w.rolled_over_credits;
 if n=0 then return jsonb_build_object('state','already_cleared','expiredAmount',0);end if;
 update public.credit_balances set balance=topup_credits+bonus_credits,current_subscription_credits=0,rolled_over_credits=0,subscription_status='cancelled',updated_at=now() where user_id=p_user returning * into w;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'adjustment',-n,'Subscription credits expired after verified Whop membership end | membership='||p_membership);
 return jsonb_build_object('state','cleared','expiredAmount',n,'balance',to_jsonb(w));
end $$;
revoke all on function public.studio_whop_expire_subscription_credits(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_whop_expire_subscription_credits(uuid,text,text,text) to service_role;
commit;