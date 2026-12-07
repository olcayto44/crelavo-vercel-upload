-- Isolated fixture database only, run in a transaction after migration, rollback.
begin;
do $t$ declare u uuid; other_user uuid; j uuid:=gen_random_uuid();j2 uuid:=gen_random_uuid();task uuid:=gen_random_uuid(); h text:=repeat('a',64);result jsonb;blocked boolean;begin
select id into u from auth.users where raw_app_meta_data->>'crelavo_fixture'='magi2-two-customer-v1' order by id limit 1;
select id into other_user from auth.users where raw_app_meta_data->>'crelavo_fixture'='magi2-two-customer-v1' and id<>u limit 1;
if u is null or other_user is null then raise exception 'fixture_required';end if;
insert into public.credit_balances(user_id,balance,reserved,rolled_over_credits,current_subscription_credits,bonus_credits,topup_credits,billing_cycle_ends_at,topup_expires_at) values(u,1000,100,100,400,100,400,now()+interval '30 days',now()+interval '30 days') on conflict(user_id) do update set balance=1000,reserved=100,rolled_over_credits=100,current_subscription_credits=400,bonus_credits=100,topup_credits=400,billing_cycle_ends_at=now()+interval '30 days',topup_expires_at=now()+interval '30 days';
blocked:=false;begin perform public.studio_wan_customer_transition(u,j,'reserve',h,'test');exception when others then if sqlerrm='wan_policy_disabled' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'gate_failed';end if;
update public.studio_wan_customer_policy set enabled=true where singleton;
result:=public.studio_wan_customer_transition(u,j,'reserve',h,'test');if result->>'state'<>'reserved' then raise exception 'reserve_failed';end if;
result:=public.studio_wan_customer_transition(u,j,'reserve',h,'test');if result->>'idempotent'<>'true' then raise exception 'replay_failed';end if;
blocked:=false;begin perform public.studio_wan_customer_transition(other_user,j,'cancel',h);exception when others then if sqlerrm='wan_request_conflict' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'owner_failed';end if;
result:=public.studio_wan_customer_transition(u,j,'cancel',h);if result->>'state'<>'cancelled' or not exists(select 1 from public.credit_balances where user_id=u and balance=1000 and reserved=100) then raise exception 'refund_failed';end if;
perform public.studio_wan_customer_transition(u,j2,'reserve',h,'test2');
perform public.studio_wan_customer_transition(u,j2,'claim',h);
blocked:=false;begin perform public.studio_wan_customer_transition(u,j2,'claim',h);exception when others then if sqlerrm='wan_claim_denied' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'duplicate_dispatch';end if;
perform public.studio_wan_customer_transition(u,j2,'submit',h,null,task);
blocked:=false;begin perform public.studio_wan_customer_transition(u,j2,'settle',h,null,task,repeat('b',64),50000,repeat('c',64),558813);exception when others then if sqlerrm='wan_private_artifact_missing' then blocked:=true;else raise;end if;end;if not blocked then raise exception 'missing_artifact_accepted';end if;
perform public.studio_wan_customer_transition(u,j2,'fail',h,null,task,repeat('b',64),0);
if not exists(select 1 from public.credit_balances where user_id=u and balance=1000 and reserved=100) then raise exception 'failed_refund';end if;
if has_function_privilege('authenticated','public.studio_wan_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint)','EXECUTE') or has_function_privilege('anon','public.studio_wan_customer_transition(uuid,uuid,text,text,text,uuid,text,integer,text,bigint)','EXECUTE') then raise exception 'grant_failed';end if;
end $t$;
rollback;
