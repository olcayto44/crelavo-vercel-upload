-- Isolated acceptance only. Do not apply to production until the legacy stage
-- worker is fenced from video jobs, a private storage adapter exists and
-- actual provider billing and customer acceptance have been verified.
create table public.central_video_runs(
 job_id uuid not null,
 ordinal integer not null,
 user_id uuid not null references auth.users(id),
 claim_token uuid not null,
 state text not null check(state in ('submitting','submitted','review','ready')),
 task_id uuid unique,
 poll_lease uuid,
 poll_expires_at timestamptz,
 proof jsonb,
 updated_at timestamptz not null default now(),
 primary key(job_id,ordinal),
 foreign key(job_id,ordinal) references public.studio_stage_steps(job_id,ordinal) on delete restrict,
 check(state not in ('submitted','ready') or task_id is not null),
 check(state<>'ready' or proof is not null)
);
alter table public.central_video_runs enable row level security;
revoke all on public.central_video_runs from public,anon,authenticated;
grant select,insert,update on public.central_video_runs to service_role;
create function public.central_video_claim(p_user uuid,p_job uuid,p_hash text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype;s public.studio_stage_steps%rowtype;a jsonb;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and category='video' and tariff_version='central-runway-v1' for update;
 if not found or j.plan_hash is distinct from p_hash then raise exception 'video_job_not_found';end if;
 if j.state not in ('queued','paused_credits') then return jsonb_build_object('claimed',false,'state',j.state);end if;
 select * into s from public.studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1 for update;
 if not found or s.operation<>'video_generate' or s.input->>'model' is distinct from 'gen4.5' or coalesce(s.input->>'duration','') !~ '^(2|3|4|5|6|7|8|9|10)$' or coalesce(s.input->>'aspect','') not in ('16:9','9:16') or length(coalesce(s.input->>'prompt','')) not between 1 and 1000 then raise exception 'invalid_video_step';end if;
 if exists(select 1 from public.central_video_runs where job_id=p_job and ordinal=s.ordinal) then raise exception 'video_step_already_started';end if;
 a:=public.studio_stage_claim(p_user,p_job,p_hash);
 if (a->>'claimed')::boolean then
 insert into public.central_video_runs(job_id,ordinal,user_id,claim_token,state) values(p_job,s.ordinal,p_user,(a->>'token')::uuid,'submitting');
 end if;
 return a;
end $$;
create function public.central_video_record_task(p_user uuid,p_job uuid,p_ordinal integer,p_token uuid,p_task uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user and state='running' for update;
 if not found then raise exception 'video_job_not_running';end if;
 update public.central_video_runs set state='submitted',task_id=p_task,updated_at=now() where job_id=p_job and ordinal=p_ordinal and user_id=p_user and claim_token=p_token and state='submitting' and task_id is null;
 if not found then raise exception 'video_submit_fence';end if;
 return jsonb_build_object('state','submitted');
end $$;
create function public.central_video_submission_review(p_user uuid,p_job uuid,p_ordinal integer,p_token uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user for update;
 if not found then raise exception 'video_job_not_found';end if;
 update public.central_video_runs set state='review',updated_at=now() where job_id=p_job and ordinal=p_ordinal and user_id=p_user and claim_token=p_token and state='submitting';
 if not found then raise exception 'video_review_fence';end if;
 perform public.studio_stage_finish(p_user,p_job,p_ordinal,p_token,'uncertain',null,null,'video_submission_unconfirmed');
 return jsonb_build_object('state','review');
end $$;
create function public.central_video_poll_claim(p_user uuid,p_job uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype;v public.central_video_runs%rowtype;s public.studio_stage_steps%rowtype; l uuid:=gen_random_uuid();
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and category='video' for update;
 if not found then raise exception 'video_job_not_found';end if;
 if j.state<>'running' then return jsonb_build_object('claimed',false,'state',j.state);end if;
 select * into v from public.central_video_runs where job_id=p_job and user_id=p_user and state in ('submitting','submitted') order by ordinal desc limit 1 for update;
 if not found then return jsonb_build_object('claimed',false,'state','review');end if;
 if v.state='submitting' then
 if v.updated_at<now()-interval '5 minutes' then
 perform public.central_video_submission_review(p_user,p_job,v.ordinal,v.claim_token);
 return jsonb_build_object('claimed',false,'state','review');
 end if;
 return jsonb_build_object('claimed',false,'state','submitting');
 end if;
 if v.poll_lease is not null and v.poll_expires_at>now() then return jsonb_build_object('claimed',false,'state','polling');end if;
 select * into s from public.studio_stage_steps where job_id=p_job and ordinal=v.ordinal and state='claimed' and claim_token=v.claim_token for update;
 if not found then raise exception 'video_step_fence';end if;
 update public.central_video_runs set poll_lease=l,poll_expires_at=now()+interval '4 minutes',updated_at=now() where job_id=p_job and ordinal=v.ordinal;
 return jsonb_build_object('claimed',true,'state','polling','ordinal',v.ordinal,'lease',l,'taskId',v.task_id,'input',s.input);
end $$;
create function public.central_video_poll_finish(p_user uuid,p_job uuid,p_ordinal integer,p_lease uuid,p_outcome text,p_proof jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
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
revoke all on function public.central_video_claim(uuid,uuid,text), public.central_video_record_task(uuid,uuid,integer,uuid,uuid), public.central_video_submission_review(uuid,uuid,integer,uuid), public.central_video_poll_claim(uuid,uuid), public.central_video_poll_finish(uuid,uuid,integer,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.central_video_claim(uuid,uuid,text), public.central_video_record_task(uuid,uuid,integer,uuid,uuid), public.central_video_submission_review(uuid,uuid,integer,uuid), public.central_video_poll_claim(uuid,uuid), public.central_video_poll_finish(uuid,uuid,integer,uuid,text,jsonb) to service_role;