-- Isolated two-scene execution journal. No API endpoint or scheduled worker is enabled.
-- Fixed test tariff: two 4-second landscape MAGI-2 scenes, 194 Crelavo credits each.
create table public.central_storyboard_jobs(
 job_id uuid primary key references public.studio_stage_jobs(id) on delete restrict,
 storyboard_id uuid not null unique,user_id uuid not null,
 foreign key(storyboard_id,user_id) references public.studio_storyboards(id,user_id) on delete restrict,
 unique(job_id,user_id)
);
create table public.central_storyboard_runs(
 job_id uuid not null,user_id uuid not null,ordinal integer not null check(ordinal between 0 and 1),
 claim_token uuid not null,scene_hash text not null check(scene_hash ~ '^[a-f0-9]{64}$'),
 state text not null check(state in ('claimed','authorized','submitted','review','ready')),
 task_id text unique check(task_id ~ '^[A-Za-z0-9_-]{1,128}$'),
 poll_lease uuid,poll_expires_at timestamptz,proof jsonb,frame_id uuid references public.model_media_assets(id),
 updated_at timestamptz not null default now(),
 primary key(job_id,ordinal),
 foreign key(job_id,user_id) references public.central_storyboard_jobs(job_id,user_id),
 foreign key(job_id,ordinal) references public.studio_stage_steps(job_id,ordinal),
 check(state not in ('submitted','ready') or task_id is not null),
 check(state<>'ready' or proof is not null)
);
alter table public.central_storyboard_jobs enable row level security;
alter table public.central_storyboard_runs enable row level security;
revoke all on public.central_storyboard_jobs,public.central_storyboard_runs from public,anon,authenticated;
grant select,insert on public.central_storyboard_jobs to service_role;
grant select,insert,update,delete on public.central_storyboard_runs to service_role;

create function public.central_storyboard_create(p_user uuid,p_storyboard uuid,p_job uuid,p_hash text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare f public.studio_storyboards%rowtype; steps jsonb; a jsonb;
begin
 select * into f from public.studio_storyboards where id=p_storyboard and user_id=p_user for update;
 if not found or f.plan_hash is distinct from p_hash or f.total_seconds<>8 or f.estimated_micro_usd<>640000 or f.draft->>'aspect' is distinct from '16:9' or f.draft->>'generateAudio' is distinct from 'true' then raise exception 'storyboard_isolated_shape';end if;
 if (select count(*) from public.studio_storyboard_scenes where storyboard_id=f.id and duration_seconds=4)<>2 then raise exception 'storyboard_isolated_shape';end if;
 select jsonb_agg(jsonb_build_object('operation','storyboard_video_generate','credits',194,'input',jsonb_build_object('sceneId',scene_id,'sceneHash',plan_hash,'duration',4,'model','magi-2')) order by ordinal) into steps from public.studio_storyboard_scenes where storyboard_id=f.id and user_id=p_user;
 a:=public.studio_stage_create(p_user,p_job,'video',f.title,p_hash,'central-poyo-storyboard-isolated-v1',steps,false);
 insert into public.central_storyboard_jobs(job_id,storyboard_id,user_id) values(p_job,f.id,p_user) on conflict(job_id) do nothing;
 if not exists(select 1 from public.central_storyboard_jobs where job_id=p_job and storyboard_id=f.id and user_id=p_user) then raise exception 'storyboard_job_conflict';end if;
 return a;
end $$;

create function public.central_storyboard_rights(p_user uuid,p_job uuid) returns boolean language sql security invoker set search_path='' as $$
 select exists(select 1 from public.central_storyboard_jobs j join public.studio_storyboards f on f.id=j.storyboard_id and f.user_id=j.user_id where j.job_id=p_job and j.user_id=p_user
 and f.profile_versions=(select jsonb_agg(jsonb_build_object('id',item_id,'version',version) order by ordinal) from public.studio_library_collection_items where collection_id=f.collection_id and user_id=p_user)
 and not exists(select 1 from public.studio_library_collection_items ci join public.studio_library_items i on i.id=ci.item_id and i.user_id=ci.user_id where ci.collection_id=f.collection_id and ci.user_id=p_user and i.archived_at is not null)
 and not exists(select 1 from public.studio_library_collection_items ci join public.studio_library_media_links ml on ml.item_id=ci.item_id and ml.version=ci.version and ml.user_id=ci.user_id left join public.studio_library_permissions p on p.media_id=ml.media_id and p.user_id=ci.user_id left join public.model_media_assets m on m.id=ml.media_id and m.user_id=ci.user_id where ci.collection_id=f.collection_id and ci.user_id=p_user and (p.status is distinct from 'verified' or m.state is distinct from 'verified' or (p.identity_kind<>'original_or_licensed' and ((m.kind='image' and not p.face_allowed) or (m.kind='audio' and not p.voice_allowed) or (m.kind='video' and (not p.face_allowed or not p.voice_allowed)))))));
$$;

create function public.central_storyboard_claim(p_user uuid,p_job uuid,p_hash text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype;s public.studio_stage_steps%rowtype;f public.studio_storyboard_scenes%rowtype;a jsonb;
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found or j.plan_hash is distinct from p_hash or j.auto_resume then raise exception 'storyboard_job_not_found';end if;
 if j.state not in ('queued','paused_credits') then return jsonb_build_object('claimed',false,'state',j.state);end if;
 select * into s from public.studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1 for update;
 if not found or s.operation<>'storyboard_video_generate' or s.credits<>194 or s.ordinal not between 0 and 1 then raise exception 'storyboard_step_invalid';end if;
 select sc.* into f from public.central_storyboard_jobs link join public.studio_storyboard_scenes sc on sc.storyboard_id=link.storyboard_id and sc.user_id=link.user_id where link.job_id=p_job and link.user_id=p_user and sc.ordinal=s.ordinal;
 if not found or f.plan_hash is distinct from s.input->>'sceneHash' then raise exception 'storyboard_step_invalid';end if;
 if not public.central_storyboard_rights(p_user,p_job) then return jsonb_build_object('claimed',false,'state','permission_review');end if;
 if s.ordinal=1 and not exists(select 1 from public.central_storyboard_runs where job_id=p_job and ordinal=0 and state='ready' and (f.depends_on is null or frame_id is not null)) then return jsonb_build_object('claimed',false,'state','waiting_previous_frame');end if;
 if exists(select 1 from public.central_storyboard_runs where job_id=p_job and ordinal=s.ordinal) then raise exception 'storyboard_duplicate_claim';end if;
 a:=public.studio_stage_claim(p_user,p_job,p_hash);
 if (a->>'claimed')::boolean then
 insert into public.central_storyboard_runs(job_id,user_id,ordinal,claim_token,scene_hash,state) values(p_job,p_user,s.ordinal,(a->>'token')::uuid,f.plan_hash,'claimed');
 a:=a||jsonb_build_object('sceneHash',f.plan_hash);
 end if;
 return a;
end $$;

create function public.central_storyboard_authorize(p_user uuid,p_job uuid,p_ordinal int,p_token uuid,p_scene_hash text) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user and state='running' and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found or not public.central_storyboard_rights(p_user,p_job) then return false;end if;
 update public.central_storyboard_runs set state='authorized',updated_at=now() where job_id=p_job and user_id=p_user and ordinal=p_ordinal and claim_token=p_token and scene_hash=p_scene_hash and state='claimed';
 return found;
end $$;

create function public.central_storyboard_record_task(p_user uuid,p_job uuid,p_ordinal int,p_token uuid,p_task text) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user and state='running' and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found or p_task is null or p_task !~ '^[A-Za-z0-9_-]{1,128}$' then raise exception 'storyboard_task_invalid';end if;
 update public.central_storyboard_runs set state='submitted',task_id=p_task,updated_at=now() where job_id=p_job and user_id=p_user and ordinal=p_ordinal and claim_token=p_token and state='authorized' and task_id is null;
 if not found then raise exception 'storyboard_task_fence';end if;
 return jsonb_build_object('state','submitted');
end $$;

create function public.central_storyboard_release_unsubmitted(p_user uuid,p_job uuid,p_ordinal int,p_token uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare a jsonb;
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found then raise exception 'storyboard_job_not_found';end if;
 perform 1 from public.central_storyboard_runs where job_id=p_job and user_id=p_user and ordinal=p_ordinal and claim_token=p_token and state in ('claimed','authorized') and task_id is null for update;
 if not found then raise exception 'storyboard_release_fence';end if;
 a:=public.studio_stage_finish(p_user,p_job,p_ordinal,p_token,'not_dispatched',null,null,'storyboard_preflight_failed');
 if a->>'state'='queued' then delete from public.central_storyboard_runs where job_id=p_job and ordinal=p_ordinal;
 else update public.central_storyboard_runs set state='review',updated_at=now() where job_id=p_job and ordinal=p_ordinal;end if;
 return a;
end $$;

create function public.central_storyboard_submission_review(p_user uuid,p_job uuid,p_ordinal int,p_token uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found then raise exception 'storyboard_job_not_found';end if;
 update public.central_storyboard_runs set state='review',updated_at=now() where job_id=p_job and user_id=p_user and ordinal=p_ordinal and claim_token=p_token and state in ('claimed','authorized') and task_id is null;
 if not found then raise exception 'storyboard_review_fence';end if;
 perform public.studio_stage_finish(p_user,p_job,p_ordinal,p_token,'uncertain',null,null,'storyboard_submission_unconfirmed');
 return jsonb_build_object('state','review');
end $$;

create function public.central_storyboard_poll_claim(p_user uuid,p_job uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare j public.studio_stage_jobs%rowtype;r public.central_storyboard_runs%rowtype;l uuid:=gen_random_uuid();
begin
 select * into j from public.studio_stage_jobs where id=p_job and user_id=p_user and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found then raise exception 'storyboard_job_not_found';end if;
 if j.state<>'running' then return jsonb_build_object('claimed',false,'state',j.state);end if;
 select * into r from public.central_storyboard_runs where job_id=p_job and user_id=p_user and state in ('claimed','authorized','submitted') order by ordinal desc limit 1 for update;
 if not found then return jsonb_build_object('claimed',false,'state','review');end if;
 if r.state<>'submitted' then
 if r.updated_at<now()-interval '5 minutes' then perform public.central_storyboard_submission_review(p_user,p_job,r.ordinal,r.claim_token);return jsonb_build_object('claimed',false,'state','review');end if;
 return jsonb_build_object('claimed',false,'state',r.state);
 end if;
 if r.poll_lease is not null and r.poll_expires_at>now() then return jsonb_build_object('claimed',false,'state','polling');end if;
 update public.central_storyboard_runs set poll_lease=l,poll_expires_at=now()+interval '4 minutes',updated_at=now() where job_id=p_job and ordinal=r.ordinal;
 return jsonb_build_object('claimed',true,'state','polling','ordinal',r.ordinal,'lease',l,'taskId',r.task_id,'duration',4);
end $$;

-- Ready settlement remains fail-closed until the verified media/credit receipt
-- transaction and derived frame registration are implemented and tested.
create function public.central_storyboard_poll_finish(p_user uuid,p_job uuid,p_ordinal int,p_lease uuid,p_outcome text,p_proof jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.central_storyboard_runs%rowtype;
begin
 perform 1 from public.studio_stage_jobs where id=p_job and user_id=p_user and state='running' and tariff_version='central-poyo-storyboard-isolated-v1' for update;
 if not found then raise exception 'storyboard_job_not_found';end if;
 select * into r from public.central_storyboard_runs where job_id=p_job and user_id=p_user and ordinal=p_ordinal and state='submitted' for update;
 if not found or p_lease is null or r.poll_lease is distinct from p_lease or r.poll_expires_at<now() then raise exception 'storyboard_poll_fence';end if;
 if p_outcome='pending' then update public.central_storyboard_runs set poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;return jsonb_build_object('state','submitted');end if;
 if p_outcome not in ('review','ready') then raise exception 'storyboard_poll_outcome';end if;
 update public.central_storyboard_runs set state='review',poll_lease=null,poll_expires_at=null,updated_at=now() where job_id=p_job and ordinal=p_ordinal;
 perform public.studio_stage_finish(p_user,p_job,p_ordinal,r.claim_token,'uncertain',null,null,'storyboard_settlement_not_enabled');
 return jsonb_build_object('state','review');
end $$;

do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('central_storyboard_create','central_storyboard_rights','central_storyboard_claim','central_storyboard_authorize','central_storyboard_record_task','central_storyboard_release_unsubmitted','central_storyboard_submission_review','central_storyboard_poll_claim','central_storyboard_poll_finish') loop
 execute format('revoke all on function %s from public,anon,authenticated',f);
 execute format('grant execute on function %s to service_role',f);
 end loop;
end $$;