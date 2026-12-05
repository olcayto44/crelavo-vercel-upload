-- Isolated test DB only. No activation, dispatch or live wallet changes.
create table public.studio_media_rehearsal_tariffs (
 version text not null, operation text not null check(operation in ('narration','avatar_video','audio_lipsync','video_translate')),
 credits integer not null check(credits between 1 and 100000), max_micro_usd integer not null check(max_micro_usd between 1 and 10000000),
 enabled boolean not null default false, primary key(version,operation)
);
create table public.studio_media_rehearsal_jobs (
 id uuid primary key, user_id uuid not null references public.profiles(id), project_id uuid not null references public.studio_projects(id),
 operation text not null, tariff_version text not null, approval_hash text not null check(approval_hash ~ '^[a-f0-9]{64}$'),
 identity_binding uuid references public.studio_character_voice_bindings(id),
 credits integer not null check(credits>0), max_micro_usd integer not null check(max_micro_usd>0),
 state text not null default 'approved' check(state in ('approved','reserved','claimed','artifact_review','reconcile_required','settled','released')),
 credit_period jsonb, provider_request_id text, artifact_sha text check(artifact_sha ~ '^[a-f0-9]{64}$'), artifact_bytes bigint check(artifact_bytes between 32 and 50000000), artifact_path text,
 foreign key(tariff_version,operation) references public.studio_media_rehearsal_tariffs(version,operation),
 unique(operation,provider_request_id)
);
create unique index studio_media_rehearsal_active on public.studio_media_rehearsal_jobs(project_id) where state in ('approved','reserved','claimed','artifact_review','reconcile_required');
create table public.studio_media_rehearsal_costs (
 job_id uuid primary key references public.studio_media_rehearsal_jobs(id), provider_request_id text not null,
 artifact_sha text not null check(artifact_sha ~ '^[a-f0-9]{64}$'), evidence_ref text not null unique,
 actual_micro_usd integer not null check(actual_micro_usd between 0 and 100000000),
 source text not null check(source in ('reviewed_provider_usage','reviewed_provider_invoice'))
);
alter table public.studio_media_rehearsal_tariffs enable row level security;
alter table public.studio_media_rehearsal_jobs enable row level security;
alter table public.studio_media_rehearsal_costs enable row level security;
revoke all on public.studio_media_rehearsal_tariffs,public.studio_media_rehearsal_jobs,public.studio_media_rehearsal_costs from public,anon,authenticated;
grant select,insert,update on public.studio_media_rehearsal_tariffs,public.studio_media_rehearsal_jobs to service_role;
grant select,insert on public.studio_media_rehearsal_costs to service_role;
create function public.studio_media_rehearsal_transition(p_user uuid,p_job uuid,p_approval text,p_action text)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.studio_media_rehearsal_jobs%rowtype; t public.studio_media_rehearsal_tariffs%rowtype; w public.credit_balances%rowtype; e public.studio_media_rehearsal_costs%rowtype;
 n integer; k integer; rr integer; cc integer; bb integer; tt integer; period jsonb; expected_path text;
begin
 if p_action is null or p_action not in ('reserve','claim','settle','release') then return 'denied';end if;
 select * into j from public.studio_media_rehearsal_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or not exists(select 1 from public.studio_projects p where p.id=j.project_id and p.user_id=p_user and ((j.operation='narration' and p.category in ('voice_clone','avatar','talking_video','video')) or (j.operation='avatar_video' and p.category in ('avatar','talking_video','virtual_model_studio')) or (j.operation in ('audio_lipsync','video_translate') and p.category='lip_sync'))) then return 'denied';end if;
 if j.state in ('settled','released') then return case when j.state='settled' and p_action='settle' then 'already_settled' when j.state='released' and p_action='release' then 'already_released' else 'denied' end;end if;
 if p_action='reserve' and j.state<>'approved' or p_action='claim' and j.state<>'reserved' or p_action='settle' and j.state<>'artifact_review' or p_action='release' and j.state<>'reserved' then return 'denied';end if;
 if p_action in ('reserve','claim','settle') and j.identity_binding is not null and not exists(select 1 from public.studio_get_character_voice_binding(p_user,j.project_id,j.identity_binding,j.approval_hash)) then return 'identity_review_required';end if;
 if p_action in ('reserve','claim') then
 select * into t from public.studio_media_rehearsal_tariffs where version=j.tariff_version and operation=j.operation for share;
 if not found or not t.enabled or t.credits<>j.credits or t.max_micro_usd<>j.max_micro_usd then return 'tariff_disabled';end if;end if;
 if p_action='settle' then
 expected_path:=p_user::text||'/'||j.project_id::text||'/'||j.id::text||'/'||j.artifact_sha||(case when j.operation='narration' then '.mp3' else '.mp4' end);
 if j.provider_request_id is null or j.artifact_sha is null or j.artifact_bytes is null or j.artifact_path is distinct from expected_path then return 'artifact_review_required';end if;
 select * into e from public.studio_media_rehearsal_costs where job_id=j.id;
 if not found or e.provider_request_id is distinct from j.provider_request_id or e.artifact_sha is distinct from j.artifact_sha then return 'cost_review_required';end if;
 if e.actual_micro_usd>j.max_micro_usd then update public.studio_media_rehearsal_jobs set state='reconcile_required' where id=j.id;return 'reconcile_required';end if;
 end if;
 if p_action='release' and (j.provider_request_id is not null or j.artifact_sha is not null) then return 'denied';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<0 or w.balance<w.reserved or w.balance<>w.current_subscription_credits+w.rolled_over_credits+w.bonus_credits+w.topup_credits or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now()) or (w.topup_credits>0 and w.topup_expires_at is not null and w.topup_expires_at<=now()) then return 'wallet_review_required';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action<>'reserve' and (w.reserved<j.credits or j.credit_period is distinct from period) then return 'wallet_review_required';end if;
 if p_action='reserve' then
 if w.balance-w.reserved<j.credits then return 'insufficient_credits';end if;
 update public.credit_balances set reserved=reserved+j.credits,updated_at=now() where user_id=p_user;
 update public.studio_media_rehearsal_jobs set state='reserved',credit_period=period where id=j.id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',j.credits,'studio-media-rehearsal:'||j.id::text);return 'reserved';
 elsif p_action='claim' then update public.studio_media_rehearsal_jobs set state='claimed' where id=j.id;return 'claimed';
 elsif p_action='release' then
 update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
 update public.studio_media_rehearsal_jobs set state='released' where id=j.id;
 return 'released';
 end if;
 n:=j.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then return 'wallet_review_required';end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 update public.studio_media_rehearsal_jobs set state='settled' where id=j.id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-media-rehearsal:'||j.id::text);return 'settled';
end; $$;
revoke all on function public.studio_media_rehearsal_transition(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.studio_media_rehearsal_transition(uuid,uuid,text,text) to service_role;
