-- Settle only the isolated two-scene tariff against decoded, private receipts.
-- A derived frame is scoped to this job, not a general user-approved library asset.
create or replace function public.central_storyboard_poll_finish(p_user uuid,p_job uuid,p_ordinal int,p_lease uuid,p_outcome text,p_proof jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype; r public.central_storyboard_runs%rowtype; s public.studio_stage_steps%rowtype; w public.credit_balances%rowtype; fr jsonb; fid uuid; expected_path text; leftover int; rr int; cc int; bb int; tt int; take int; next_cost int; next_state text;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found then raise exception 'storyboard_job_not_found';end if;
 select * into r from public.central_storyboard_runs where job_id=p_job and user_id=p_user and ordinal=p_ordinal for update;
 if not found then raise exception 'storyboard_run_missing';end if;
 if r.state='ready' then return jsonb_build_object('state',j.state,'idempotent',true);end if;
 if j.state<>'running' or r.state<>'submitted' or p_lease is null or r.poll_lease is distinct from p_lease or r.poll_expires_at is null or r.poll_expires_at<now() then raise exception 'storyboard_poll_fence';end if;
 if p_outcome='pending' then update public.central_storyboard_runs set poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;return jsonb_build_object('state','submitted');end if;
 if p_outcome='review' then
  update public.central_storyboard_runs set state='review',poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
  perform public.studio_stage_finish(p_user,p_job,p_ordinal,r.claim_token,'uncertain',null,null,'storyboard_provider_or_delivery_unconfirmed');return jsonb_build_object('state','review');
 end if;
 select * into s from public.studio_stage_steps where job_id=p_job and ordinal=p_ordinal and state='claimed' and claim_token=r.claim_token for update;
 if not found or s.credits<>194 or s.operation<>'storyboard_video_generate' then raise exception 'storyboard_step_fence';end if;
 if p_outcome is distinct from 'ready' or jsonb_typeof(p_proof) is distinct from 'object' or p_proof->>'status' is distinct from 'decoded_mp4' or coalesce(p_proof->>'sha256','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'byteLength','') !~ '^[0-9]{2,8}$' or (p_proof->>'byteLength')::int not between 32 and 50000000 or jsonb_typeof(p_proof->'durationSeconds') is distinct from 'number' or abs((p_proof->>'durationSeconds')::numeric-4)>0.5 or p_proof->>'width' is distinct from '1920' or p_proof->>'height' is distinct from '1080' or p_proof->'audioVerified' is distinct from 'true'::jsonb or p_proof->'providerCredits' is distinct from '64'::jsonb then raise exception 'storyboard_receipt_invalid';end if;
 expected_path:=p_user::text||'/'||p_job::text||'/'||p_ordinal::text||'/'||(p_proof->>'sha256')||'.mp4';
 if p_proof->>'path' is distinct from expected_path then raise exception 'storyboard_receipt_scope';end if;
 fr:=p_proof->'frame';
 if p_ordinal=0 then
  if jsonb_typeof(fr) is distinct from 'object' or coalesce(fr->>'sha256','') !~ '^[a-f0-9]{64}$' or fr->>'sourceVideoHash' is distinct from p_proof->>'sha256' or coalesce(fr->>'bytes','') !~ '^[0-9]{2,7}$' or (fr->>'bytes')::int not between 32 and 2000000 or fr->>'width' is distinct from '1920' or fr->>'height' is distinct from '1080' then raise exception 'storyboard_frame_invalid';end if;
  fid:=(fr->>'id')::uuid;
  if fid is null or fr->>'path' is distinct from p_user::text||'/'||fid::text||'/original' then raise exception 'storyboard_frame_scope';end if;
 elsif fr is not null then raise exception 'storyboard_frame_unexpected';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<s.credits or w.balance<s.credits or w.balance<>w.current_subscription_credits+w.rolled_over_credits+w.topup_credits+w.bonus_credits or (s.credit_period->'billing' is distinct from to_jsonb(w.billing_cycle_ends_at) and not (s.credit_period->>'billing' is null and w.billing_cycle_ends_at is null)) or (s.credit_period->'rollover' is distinct from to_jsonb(w.last_rollover_at) and not (s.credit_period->>'rollover' is null and w.last_rollover_at is null)) or (s.credit_period->>'topup' is not null and (w.topup_expires_at is null or w.topup_expires_at<(s.credit_period->>'topup')::timestamptz)) then
  update public.central_storyboard_runs set state='review',proof=p_proof,poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
  perform public.studio_stage_finish(p_user,p_job,p_ordinal,r.claim_token,'uncertain',null,null,'storyboard_wallet_or_period_changed');return jsonb_build_object('state','review');
 end if;
 if fid is not null then
  insert into public.model_media_assets(id,user_id,model_id,kind,mime,bytes,object_key,state,sha256) values(fid,p_user,'storyboard-derived','image','image/jpeg',(fr->>'bytes')::int,fr->>'path','verified',fr->>'sha256');
 end if;
 leftover:=s.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 take:=least(rr,leftover);rr:=rr-take;leftover:=leftover-take;take:=least(cc,leftover);cc:=cc-take;leftover:=leftover-take;take:=least(bb,leftover);bb:=bb-take;leftover:=leftover-take;take:=least(tt,leftover);tt:=tt-take;leftover:=leftover-take;
 if leftover<>0 or least(rr,cc,bb,tt)<0 then raise exception 'storyboard_wallet_bucket_mismatch';end if;
 update public.credit_balances set balance=balance-s.credits,reserved=reserved-s.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 update public.studio_stage_steps set state='ready',receipt=jsonb_build_object('provider','poyo','model','magi-2','taskId',r.task_id,'delivery',p_proof),completed_at=now(),error_code=null where job_id=p_job and ordinal=p_ordinal;
 update public.central_storyboard_runs set state='ready',proof=p_proof,frame_id=fid,poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',s.credits,'central-storyboard:'||p_job::text||':'||p_ordinal::text);
 select credits into next_cost from public.studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1;
 next_state:=case when next_cost is null then 'ready' when w.balance-w.reserved<next_cost then 'paused_credits' else 'queued' end;
 update public.studio_stage_jobs set state=next_state,spent_credits=spent_credits+s.credits,updated_at=now() where id=p_job;
 return jsonb_build_object('state',next_state,'spent',j.spent_credits+s.credits);
end $$;
revoke all on function public.central_storyboard_poll_finish(uuid,uuid,int,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.central_storyboard_poll_finish(uuid,uuid,int,uuid,text,jsonb) to service_role;
create table public.central_storyboard_films(
 job_id uuid primary key,user_id uuid not null,proof jsonb not null,created_at timestamptz not null default now(),
 foreign key(job_id,user_id) references public.central_storyboard_jobs(job_id,user_id)
);
alter table public.central_storyboard_films enable row level security;
revoke all on public.central_storyboard_films from public,anon,authenticated;
grant select,insert on public.central_storyboard_films to service_role;
create function public.central_storyboard_film_finish(p_user uuid,p_job uuid,p_proof jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype; existing jsonb; hashes jsonb;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and state='ready' and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found or j.spent_credits<>388 or j.total_credits<>388 then raise exception 'storyboard_film_not_ready';end if;
 select jsonb_agg(proof->>'sha256' order by ordinal) into hashes from public.central_storyboard_runs where job_id=p_job and user_id=p_user and state='ready';
 if jsonb_array_length(hashes) is distinct from 2 or p_proof->'sceneHashes' is distinct from hashes or p_proof->>'status' is distinct from 'decoded_mp4' or p_proof->>'sceneCount' is distinct from '2' or p_proof->>'width' is distinct from '1920' or p_proof->>'height' is distinct from '1080' or p_proof->'audioVerified' is distinct from 'true'::jsonb or coalesce(p_proof->>'sha256','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'byteLength','') !~ '^[0-9]{2,8}$' or (p_proof->>'byteLength')::int not between 32 and 50000000 or jsonb_typeof(p_proof->'durationSeconds') is distinct from 'number' or abs((p_proof->>'durationSeconds')::numeric-8)>1 or p_proof->>'path' is distinct from p_user::text||'/'||p_job::text||'/99/'||(p_proof->>'sha256')||'.mp4' then raise exception 'storyboard_film_proof';end if;
 select proof into existing from public.central_storyboard_films where job_id=p_job;
 if found then return jsonb_build_object('state','ready','idempotent',true,'proof',existing);end if;
 insert into public.central_storyboard_films(job_id,user_id,proof) values(p_job,p_user,p_proof);
 return jsonb_build_object('state','ready','proof',p_proof);
end $$;
revoke all on function public.central_storyboard_film_finish(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.central_storyboard_film_finish(uuid,uuid,jsonb) to service_role;