begin;
create or replace function public.studio_legacy_spend_atomic(p_user uuid,p_amount integer,p_session text,p_type text)
returns jsonb language plpgsql set search_path='' as $$
declare w public.credit_balances%rowtype; prior_count bigint; prior_match bigint; left_to_spend integer; take integer; key text;
begin
 if p_user is null or p_amount is null or p_amount not between 1 and 100000 or p_session is null or length(p_session) not between 1 and 180 or p_session<>trim(p_session) or p_session ~ '[[:cntrl:]]' or p_type is null or length(p_type)>80 or p_type ~ '[[:cntrl:]]' then raise exception 'spend_scope_invalid';end if;
 key:='assistant-download:'||p_session;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-legacy-spend:'||p_user::text||':'||key,0));
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found then raise exception 'wallet_unavailable';end if;
 if w.balance is null or w.reserved is null or w.balance<0 or w.reserved<0 or w.balance<w.reserved or w.current_subscription_credits is null or w.rolled_over_credits is null or w.topup_credits is null or w.bonus_credits is null or least(w.current_subscription_credits,w.rolled_over_credits,w.topup_credits,w.bonus_credits)<0 or w.balance<>w.current_subscription_credits::bigint+w.rolled_over_credits+w.topup_credits+w.bonus_credits then raise exception 'wallet_reconciliation_required';end if;
 select count(*),count(*) filter(where type='spend' and amount=p_amount and note='assistant_download:'||coalesce(nullif(p_type,''),'unknown')) into prior_count,prior_match from public.credit_events where user_id=p_user and stripe_session_id=key;
 if prior_count>0 then
  if prior_count<>1 or prior_match<>1 then raise exception 'spend_request_conflict';end if;
  return jsonb_build_object('available',w.balance-w.reserved,'reserved',w.reserved,'spent',0,'idempotent',true);
 end if;
 if w.balance-w.reserved<p_amount then return jsonb_build_object('available',w.balance-w.reserved,'reserved',w.reserved,'spent',0,'insufficient',true);end if;
 left_to_spend:=p_amount;
 take:=least(w.rolled_over_credits,left_to_spend);w.rolled_over_credits:=w.rolled_over_credits-take;left_to_spend:=left_to_spend-take;
 take:=least(w.current_subscription_credits,left_to_spend);w.current_subscription_credits:=w.current_subscription_credits-take;left_to_spend:=left_to_spend-take;
 take:=least(w.bonus_credits,left_to_spend);w.bonus_credits:=w.bonus_credits-take;left_to_spend:=left_to_spend-take;
 take:=least(w.topup_credits,left_to_spend);w.topup_credits:=w.topup_credits-take;left_to_spend:=left_to_spend-take;
 if left_to_spend<>0 then raise exception 'wallet_reconciliation_required';end if;
 w.balance:=w.balance-p_amount;
 update public.credit_balances set balance=w.balance,rolled_over_credits=w.rolled_over_credits,current_subscription_credits=w.current_subscription_credits,bonus_credits=w.bonus_credits,topup_credits=w.topup_credits,updated_at=now() where user_id=p_user;
 insert into public.credit_events(user_id,amount,type,note,stripe_session_id) values(p_user,p_amount,'spend','assistant_download:'||coalesce(nullif(p_type,''),'unknown'),key);
 return jsonb_build_object('available',w.balance-w.reserved,'reserved',w.reserved,'spent',p_amount,'idempotent',false);
end $$;
revoke all on function public.studio_legacy_spend_atomic(uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_legacy_spend_atomic(uuid,integer,text,text) to service_role;
commit;
