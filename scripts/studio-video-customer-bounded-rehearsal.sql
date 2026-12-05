-- ISOLATED database only: run after base, owner-pilot and customer candidate migrations in one rollback transaction.
do $test$
declare u1 uuid:=gen_random_uuid();u2 uuid:=gen_random_uuid();u3 uuid:=gen_random_uuid();j1 uuid:=gen_random_uuid();j2 uuid:=gen_random_uuid();j3 uuid:=gen_random_uuid();u uuid; a jsonb; denied boolean; w public.credit_balances%rowtype;
begin
 insert into public.studio_video_live_tariffs values('magi2-customer-v1','controlled_1080p_video_test',600,320000,'isolated synthetic tariff',true);
 foreach u in array array[u1,u2,u3] loop
 insert into auth.users(id,email,created_at,updated_at,raw_user_meta_data) values(u,u::text||'@example.invalid',now(),now(),'{}'::jsonb);
 insert into public.profiles(id,email,role) values(u,u::text||'@example.invalid','user') on conflict(id) do nothing;
 insert into public.credit_balances(user_id,balance,bonus_credits,reserved) values(u,1000,1000,0) on conflict(user_id) do update set balance=1000,bonus_credits=1000,reserved=0;
 end loop;
 execute 'set local role service_role';
 denied:=false;begin perform public.studio_video_live_enqueue(u1,j1,repeat('a',64),'magi2-customer-v1','controlled_1080p_video_test',4,'16:9','fixture',repeat('b',64));exception when others then if sqlerrm='video_customer_disabled' then denied:=true;else raise;end if;end;
 if not denied then raise exception 'default gate failed';end if;
 execute 'reset role';
 update public.studio_video_customer_policy set enabled=true where singleton;
 execute 'set local role service_role';
 a:=public.studio_video_live_enqueue(u1,j1,repeat('a',64),'magi2-customer-v1','controlled_1080p_video_test',4,'16:9','fixture',repeat('b',64));
 if a->>'state'<>'reserved' then raise exception 'first enqueue failed';end if;
 a:=public.studio_video_live_enqueue(u2,j2,repeat('c',64),'magi2-customer-v1','controlled_1080p_video_test',4,'16:9','fixture',repeat('d',64));
 if a->>'state'<>'reserved' then raise exception 'second enqueue failed';end if;
 if public.studio_video_live_claim(u1,j1,repeat('a',64),repeat('b',64)) is distinct from true then raise exception 'first claim failed';end if;
 if public.studio_video_live_claim(u1,j1,repeat('a',64),repeat('b',64)) is distinct from false then raise exception 'duplicate claim';end if;
 denied:=false;begin perform public.studio_video_live_claim(u2,j2,repeat('c',64),repeat('d',64));exception when others then if sqlerrm='video_customer_capacity' then denied:=true;else raise;end if;end;
 if not denied then raise exception 'capacity failed';end if;
 denied:=false;begin perform public.studio_video_live_claim(u2,j1,repeat('a',64),repeat('b',64));exception when others then if sqlerrm='video_hold_unverified' then denied:=true;else raise;end if;end;
 if not denied then raise exception 'owner fence failed';end if;
 perform public.studio_video_live_observe(u1,j1,repeat('b',64),'accepted','synthetic-task-1',null);
 perform public.studio_video_live_observe(u1,j1,repeat('b',64),'failed_review','synthetic-task-1',null);
 denied:=false;begin perform public.studio_video_live_release_failed(u1,j1,'synthetic-task-1');exception when others then if sqlerrm='video_failure_cost_unverified' then denied:=true;else raise;end if;end;
 if not denied then raise exception 'uncertain failure released';end if;
 -- simulate terminal zero charge evidence in isolated fixture only
 update public.studio_video_live_attempts set reported_credits=0 where reservation_id=j1;
 a:=public.studio_video_live_release_failed(u1,j1,'synthetic-task-1');if a->>'state'<>'cancelled' or (a->>'released')::int<>600 then raise exception 'release failed';end if;
 a:=public.studio_video_live_release_failed(u1,j1,'synthetic-task-1');if (a->>'idempotent')::boolean is distinct from true then raise exception 'repeat release failed';end if;
 select * into w from public.credit_balances where user_id=u1;if w.balance<>1000 or w.reserved<>0 then raise exception 'wallet refund failed';end if;
 if public.studio_video_live_claim(u2,j2,repeat('c',64),repeat('d',64)) is distinct from true then raise exception 'second claim failed';end if;
 denied:=false;begin perform public.studio_video_live_enqueue(u3,j3,repeat('e',64),'magi2-customer-v1','controlled_1080p_video_test',4,'16:9','fixture',repeat('f',64));exception when others then if sqlerrm='video_customer_daily_limit' then denied:=true;else raise;end if;end;
 if not denied then raise exception 'admission budget failed';end if;
 select * into w from public.credit_balances where user_id=u3;if w.balance<>1000 or w.reserved<>0 then raise exception 'third wallet changed';end if;
 if (select count(*) from public.studio_video_live_attempts where dispatch_scope='customer')<>2 then raise exception 'claim count failed';end if;
 if has_function_privilege('anon','public.studio_video_live_claim(uuid,uuid,text,text)','execute') or has_function_privilege('authenticated','public.studio_video_live_claim(uuid,uuid,text,text)','execute') or has_table_privilege('authenticated','public.studio_video_customer_policy','update') or has_table_privilege('service_role','public.studio_video_customer_policy','update') then raise exception 'permissions failed';end if;
end $test$;
