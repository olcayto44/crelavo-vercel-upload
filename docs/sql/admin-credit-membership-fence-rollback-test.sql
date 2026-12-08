begin;
-- Isolated database only; subscriptions is absent there. This fixture is rolled back.
create table if not exists public.subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid,provider text not null,membership_id text,customer_id text,plan_id text,product_id text,billing_interval text,status text not null,trial_started_at timestamptz,trial_ends_at timestamptz,current_period_start_at timestamptz,current_period_end_at timestamptz,cancel_at timestamptz,canceled_at timestamptz,last_payment_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(provider,membership_id));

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
do $t$ declare u uuid; w public.credit_balances%rowtype; res jsonb; m text:='mem_fixture_wallet_20261208'; ended timestamptz:=now()-interval '1 day'; c integer; begin
 select id into u from auth.users where raw_app_meta_data->>'crelavo_fixture'='magi2-two-customer-v1' limit 1;if u is null then raise exception 'isolated_fixture_required';end if;
 insert into public.credit_balances(user_id,balance,reserved,rolled_over_credits,current_subscription_credits,bonus_credits,topup_credits,active_subscription_package,active_subscription_billing,billing_cycle_ends_at) values(u,1000,400,200,300,200,300,'pro','monthly',ended) on conflict(user_id) do update set balance=1000,reserved=400,rolled_over_credits=200,current_subscription_credits=300,bonus_credits=200,topup_credits=300,active_subscription_package='pro',active_subscription_billing='monthly',billing_cycle_ends_at=ended;
 select count(*) into c from public.credit_events where user_id=u;
 res:=public.studio_admin_adjust_credits(u,-601,'test denied');if res->>'state'<>'insufficient' then raise exception 'hold_not_protected';end if;
 res:=public.studio_admin_adjust_credits(u,-250,'test removal');select * into w from public.credit_balances where user_id=u;
 if res->>'state'<>'adjusted' or w.balance<>750 or w.reserved<>400 or w.bonus_credits<>0 or w.rolled_over_credits<>150 then raise exception 'bucket_mismatch';end if;
 res:=public.studio_admin_adjust_credits(u,100,'test addition');if (res->>'balance')::int<>850 or (res->>'reserved')::int<>400 then raise exception 'add_failed';end if;
 res:=public.studio_whop_expire_subscription_credits(u,m,'pro','monthly');if res->>'state'<>'active_reservation_review' then raise exception 'cancel_hold';end if;
 update public.credit_balances set reserved=0 where user_id=u;
 res:=public.studio_whop_expire_subscription_credits(u,m,'pro','monthly');if res->>'state'<>'membership_review' then raise exception 'unbound_cancel';end if;
 insert into public.subscriptions(provider,membership_id,user_id,status,current_period_end_at) values('whop',m,u,'deactivated',ended);
 res:=public.studio_whop_expire_subscription_credits(u,m,'other','monthly');if res->>'state'<>'membership_review' then raise exception 'stale_cancel';end if;
 res:=public.studio_whop_expire_subscription_credits(u,m,'pro','monthly');if res->>'state'<>'cleared' or (res->>'expiredAmount')::int<>450 then raise exception 'verified_cancel';end if;
 select * into w from public.credit_balances where user_id=u;if w.balance<>400 or w.reserved<>0 or w.topup_credits<>300 or w.bonus_credits<>100 then raise exception 'non_expiring_credit_lost';end if;
 res:=public.studio_whop_expire_subscription_credits(u,m,'pro','monthly');if res->>'state'<>'already_cleared' then raise exception 'duplicate_cancel';end if;
 if (select count(*) from public.credit_events where user_id=u)<>c+3 then raise exception 'event_count';end if;
 if has_function_privilege('anon','public.studio_admin_adjust_credits(uuid,integer,text)','EXECUTE') or has_function_privilege('authenticated','public.studio_whop_expire_subscription_credits(uuid,text,text,text)','EXECUTE') then raise exception 'permission_scope';end if;
end $t$;
select 'PASS atomic admin and membership hold protection' result;
rollback;