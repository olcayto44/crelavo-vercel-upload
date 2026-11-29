create or replace function public.central_poyo_recover_verified(p_user uuid,p_job uuid,p_task text,p_proof jsonb) returns jsonb language plpgsql security invoker set search_path to '' as $$
declare j public.studio_stage_jobs%rowtype; s public.studio_stage_steps%rowtype; v public.central_poyo_runs%rowtype; lease uuid;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and category='video' and tariff_version='central-poyo-magi-canary-v1' for update;
 if not found then raise exception 'recovery_job_missing';end if;
 select * into v from public.central_poyo_runs where job_id=p_job and ordinal=0 and user_id=p_user and task_id=p_task for update;
 if not found then raise exception 'recovery_task_missing';end if;
 if j.state='ready' and v.state='ready' then return jsonb_build_object('state','ready','idempotent',true);end if;
 select * into s from public.studio_stage_steps where job_id=p_job and ordinal=0 and claim_token=v.claim_token for update;
 if not found or j.state<>'reconcile_required' or j.auto_resume or j.spent_credits<>0 or v.state<>'review' or v.proof is not null or v.poll_lease is not null or s.state<>'reconcile_required' or s.error_code is distinct from 'video_poll_or_delivery_unconfirmed' or s.receipt is not null then raise exception 'recovery_fence';end if;
 if exists(select 1 from public.credit_events where user_id=p_user and note='central-poyo:'||p_job::text||':0') then raise exception 'recovery_already_debited';end if;
 if p_proof->'providerCredits' is distinct from '64'::jsonb or p_proof->'audioVerified' is distinct from 'true'::jsonb or p_proof->>'path' is distinct from p_user::text||'/'||p_job::text||'/0/'||(p_proof->>'sha256')||'.mp4' or not exists(select 1 from storage.objects where bucket_id='central-video-private' and name=p_proof->>'path') then raise exception 'recovery_artifact_missing';end if;
 lease:=gen_random_uuid();
 update public.studio_stage_jobs set state='running',updated_at=now() where id=p_job;
 update public.studio_stage_steps set state='claimed',error_code=null where job_id=p_job and ordinal=0;
 update public.central_poyo_runs set state='submitted',poll_lease=lease,poll_expires_at=now()+interval '4 minutes',updated_at=now() where job_id=p_job and ordinal=0;
 return public.central_poyo_poll_finish(p_user,p_job,0,lease,'ready',p_proof);
end $$;
revoke all on function public.central_poyo_recover_verified(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.central_poyo_recover_verified(uuid,uuid,text,jsonb) to service_role;