-- Manual isolated test only. Never run against production. Entire transaction rolls back.
begin;
do $$
declare u uuid; j uuid:=gen_random_uuid(); h text:=repeat('9',64); wallet public.credit_balances%rowtype; a jsonb; token uuid; next_cost int; before_events bigint;
begin
 select user_id into u from public.central_poyo_runs where state='ready' limit 1;
 select * into wallet from public.credit_balances where user_id=u for update;
 if not found or wallet.balance-wallet.reserved<2 then raise exception 'rehearsal_wallet_unavailable';end if;
 next_cost:=least(194,wallet.balance-wallet.reserved);
 select count(*) into before_events from public.credit_events where user_id=u;
 perform public.studio_stage_create(u,j,'video','Synthetic storyboard reservation rehearsal',h,'storyboard-rehearsal-disabled-v1',jsonb_build_array(jsonb_build_object('operation','storyboard_rehearsal','credits',next_cost,'input',jsonb_build_object('scene',0)),jsonb_build_object('operation','storyboard_rehearsal','credits',next_cost,'input',jsonb_build_object('scene',1))),false);
 -- Temporarily simulate insufficient available credits in this rollback-only transaction.
 update public.credit_balances set reserved=balance where user_id=u;
 a:=public.studio_stage_claim(u,j,h);
 if a->>'state'<>'paused_credits' or a->>'claimed'<>'false' then raise exception 'reservation_pause_failed';end if;
 update public.credit_balances set reserved=wallet.reserved where user_id=u;
 a:=public.studio_stage_claim(u,j,h);
 if a->>'claimed'<>'true' or (a->>'ordinal')::int<>0 or (select reserved from public.credit_balances where user_id=u)<>wallet.reserved+next_cost then raise exception 'reservation_resume_failed';end if;
 token:=(a->>'token')::uuid;
 a:=public.studio_stage_claim(u,j,h);
 if a->>'claimed'<>'false' or (select reserved from public.credit_balances where user_id=u)<>wallet.reserved+next_cost then raise exception 'double_reservation';end if;
 a:=public.studio_stage_finish(u,j,0,token,'not_dispatched',null,null,'synthetic_rehearsal_no_provider');
 if a->>'state'<>'queued' or (select reserved from public.credit_balances where user_id=u)<>wallet.reserved or (select balance from public.credit_balances where user_id=u)<>wallet.balance then raise exception 'reservation_release_failed';end if;
 if (select count(*) from public.credit_events where user_id=u)<>before_events then raise exception 'unexpected_credit_event';end if;
end $$;
rollback;