create or replace function public.central_video_poll_finish(p_user uuid,p_job uuid,p_ordinal integer,p_lease uuid,p_outcome text,p_proof jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype;v public.central_video_runs%rowtype;s public.studio_stage_steps%rowtype;w public.credit_balances%rowtype;leftover integer;r integer;c integer;b integer;t integer;take integer;next_cost integer;available integer;next_state text;expected_path text;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and category='video' for update;
 if not found then raise exception 'video_job_not_found';end if;
 select * into v from public.central_video_runs where job_id=p_job and ordinal=p_ordinal and user_id=p_user for update;
 if not found then raise exception 'video_run_not_found';end if;
 if v.state='ready' then return jsonb_build_object('state',j.state,'idempotent',true);end if;
 if j.state<>'running' or v.state<>'submitted' or v.poll_lease is distinct from p_lease or p_lease is null or v.poll_expires_at<now() then raise exception 'video_poll_fence';end if;
 select * into s from public.studio_stage_steps where job_id=p_job and ordinal=p_ordinal and state='claimed' and claim_token=v.claim_token for update;
 if not found then raise exception 'video_step_fence';end if;
 if p_outcome='pending' then update public.central_video_runs set poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;return jsonb_build_object('state','submitted');end if;
 if p_outcome='review' then
 update public.central_video_runs set state='review',poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
 perform public.studio_stage_finish(p_user,p_job,p_ordinal,v.claim_token,'uncertain',null,null,'video_poll_or_delivery_unconfirmed');return jsonb_build_object('state','review');
 end if;
 if p_outcome<>'ready' or jsonb_typeof(p_proof) is distinct from 'object' or p_proof->>'status' is distinct from 'decoded_mp4' or coalesce(p_proof->>'sha256','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'byteLength','') !~ '^[0-9]{2,8}$' or (p_proof->>'byteLength')::int not between 32 and 67108864 or coalesce(p_proof->>'durationSeconds','') !~ '^[0-9]{1,3}(\.[0-9]+)?$' then raise exception 'video_proof_invalid';end if;
 expected_path:=p_user::text||'/'||p_job::text||'/'||p_ordinal::text||'/'||(p_proof->>'sha256')||'.mp4';
 if p_proof->>'path' is distinct from expected_path or abs((p_proof->>'durationSeconds')::numeric-(s.input->>'duration')::numeric)>0.5 then raise exception 'video_proof_scope_or_duration';end if;
 if (p_proof->>'width') is distinct from (case when s.input->>'aspect'='16:9' then '1280' else '720' end) or (p_proof->>'height') is distinct from (case when s.input->>'aspect'='16:9' then '720' else '1280' end) then raise exception 'video_geometry_mismatch';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<s.credits or w.balance<s.credits or w.balance<>w.current_subscription_credits+w.rolled_over_credits+w.topup_credits+w.bonus_credits or (s.credit_period->'billing' is distinct from to_jsonb(w.billing_cycle_ends_at) and not (s.credit_period->>'billing' is null and w.billing_cycle_ends_at is null)) or (s.credit_period->'rollover' is distinct from to_jsonb(w.last_rollover_at) and not (s.credit_period->>'rollover' is null and w.last_rollover_at is null)) or (s.credit_period->>'topup' is not null and (w.topup_expires_at is null or w.topup_expires_at<(s.credit_period->>'topup')::timestamptz)) then
 update public.central_video_runs set state='review',proof=p_proof,poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
 perform public.studio_stage_finish(p_user,p_job,p_ordinal,v.claim_token,'uncertain',null,null,'video_wallet_or_period_changed');return jsonb_build_object('state','review');
 end if;
 leftover:=s.credits;r:=w.rolled_over_credits;c:=w.current_subscription_credits;b:=w.bonus_credits;t:=w.topup_credits;
 take:=least(r,leftover);r:=r-take;leftover:=leftover-take;take:=least(c,leftover);c:=c-take;leftover:=leftover-take;take:=least(b,leftover);b:=b-take;leftover:=leftover-take;take:=least(t,leftover);t:=t-take;leftover:=leftover-take;
 if leftover<>0 or least(r,c,b,t)<0 then raise exception 'video_wallet_bucket_mismatch';end if;
 update public.credit_balances set balance=balance-s.credits,reserved=reserved-s.credits,rolled_over_credits=r,current_subscription_credits=c,bonus_credits=b,topup_credits=t,updated_at=now() where user_id=p_user;
 update public.studio_stage_steps set state='ready',receipt=jsonb_build_object('provider','runway','model','gen4.5','taskId',v.task_id,'delivery',p_proof),completed_at=now(),error_code=null where job_id=p_job and ordinal=p_ordinal;
 update public.central_video_runs set state='ready',proof=p_proof,poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',s.credits,'central-video:'||p_job::text||':'||p_ordinal::text);
 select credits into next_cost from public.studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1;
 available:=w.balance-w.reserved;
 next_state:=case when next_cost is null then 'ready' when available<next_cost then 'paused_credits' else 'queued' end;
 update public.studio_stage_jobs set state=next_state,spent_credits=spent_credits+s.credits,updated_at=now() where id=p_job;
 return jsonb_build_object('state',next_state,'spent',j.spent_credits+s.credits,'remaining',j.total_credits-j.spent_credits-s.credits);
end $$;

-- The image-only scheduler must not claim or expire asynchronous video work.
create or replace function public.studio_stage_funded_queue(p_user uuid,p_limit integer) returns table(id uuid,user_id uuid) language sql stable set search_path to 'public','pg_temp' as $$
 select j.id,j.user_id from studio_stage_jobs j
 join credit_balances w on w.user_id=j.user_id
 join lateral(select s.credits from studio_stage_steps s where s.job_id=j.id and s.state='pending' order by s.ordinal limit 1) n on true
 where j.user_id=p_user and j.category in ('image','brand_kit','visual_clone','virtual_model_studio') and j.auto_resume and j.state in ('queued','paused_credits') and w.balance-w.reserved>=n.credits
 order by j.updated_at asc,j.id limit greatest(1,least(coalesce(p_limit,1),20))
$$;
create or replace function public.studio_stage_mark_stale(p_user uuid) returns integer language plpgsql set search_path to 'public','pg_temp' as $$
declare j studio_stage_jobs%rowtype;n integer:=0;
begin
 for j in select * from studio_stage_jobs where user_id=p_user and category in ('image','brand_kit','visual_clone','virtual_model_studio') and state='running' and updated_at<now()-interval '5 minutes' for update skip locked loop
  update studio_stage_steps set state='reconcile_required',error_code='worker_lease_expired' where job_id=j.id and state='claimed';
  update studio_stage_jobs set state='reconcile_required',updated_at=now() where id=j.id;
  n:=n+1;
 end loop; return n;
end $$;
revoke all on function public.central_video_poll_finish(uuid,uuid,integer,uuid,text,jsonb),public.studio_stage_funded_queue(uuid,integer),public.studio_stage_mark_stale(uuid) from public,anon,authenticated;
grant execute on function public.central_video_poll_finish(uuid,uuid,integer,uuid,text,jsonb),public.studio_stage_funded_queue(uuid,integer),public.studio_stage_mark_stale(uuid) to service_role;