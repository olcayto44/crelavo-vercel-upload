-- Machine review is distinct from human acceptance. Disabled unless the exact
-- policy is explicitly released after real detailed-provider acceptance.
begin;
create or replace function public.studio_enhance_machine_review_v2(p_id uuid,p_task text,p_sha text)
returns jsonb language plpgsql security definer set search_path='' as $machine$
declare cfg jsonb; e jsonb; r public.studio_video_edit_reservations%rowtype; reviewer text;
begin
 if p_id is null or p_task is null or coalesce(p_sha,'') !~ '^[a-f0-9]{64}$' then raise exception 'machine_scope';end if;
 select value into cfg from public.platform_configs where key='enhance_full_frame_auto_approval_v2';
 if cfg->>'enabled' is distinct from 'true' or cfg->>'policy' is distinct from 'enhance-full-frame-fidelity-v2' or cfg->>'providerAcceptanceVerified' is distinct from 'true' then raise exception 'machine_policy_closed';end if;
 select * into r from public.studio_video_edit_reservations where id=p_id and operation='enhance';
 if not found then raise exception 'machine_enhance_only';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-edit:'||r.user_id::text,0));
 select * into r from public.studio_video_edit_reservations where id=p_id and operation='enhance' for update;
 select value into e from public.platform_configs where key='special_full_frame_quality_v2:'||p_id::text;
 if e->>'policy' is distinct from 'enhance-full-frame-fidelity-v2' or e->>'decision' is distinct from 'eligible' or e->>'reservationId' is distinct from p_id::text or e->>'taskId' is distinct from p_task or e->>'sourceSha' is distinct from r.source_sha256 or e->>'resultSha' is distinct from p_sha or e->>'geometryPassed' is distinct from 'true' or e->>'timingPassed' is distinct from 'true' or e->>'detailGain' is distinct from 'true' then raise exception 'machine_evidence_scope';end if;
 if not coalesce((e->>'frameCount')::integer between 5 and 152 and (e->>'minSsim')::numeric between .96 and 1.001 and (e->>'maxMae')::numeric between 0 and 6 and (e->>'maxLargeChange')::numeric between 0 and .025 and (e->>'minSourceDetail')::numeric>=2 and (e->>'meanDetailRatio')::numeric between 1.02 and 1.8 and (e->>'minDetailRatio')::numeric>=.98 and (e->>'maxDetailRatio')::numeric<=1.8 and (e->>'maxEdgeError')::numeric between 0 and 5 and (e->>'maxColorMae')::numeric between 0 and 7 and (e->>'maxColorLargeChange')::numeric between 0 and .025 and (e->>'hasAudio'='false' and e->'audio'='null'::jsonb or e->>'hasAudio'='true' and e->'audio'->>'pass'='true' and (e->'audio'->>'correlation')::numeric between .98 and 1.001 and (e->'audio'->>'energyRatio')::numeric between .8 and 1.25),false) then raise exception 'machine_evidence_thresholds';end if;
 reviewer:=encode(sha256(convert_to(jsonb_build_object('kind','machine','policy','enhance-full-frame-fidelity-v2','proof',e)::text,'UTF8')),'hex');
 -- Existing review checks immutable artifact, task, candidate, actual receipt and
 -- atomically settles once. Reviewer digest is explicitly machine-derived.
 return public.studio_special_customer_review(p_id,p_task,p_sha,true,reviewer);
end $machine$;
revoke all on function public.studio_enhance_machine_review_v2(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_enhance_machine_review_v2(uuid,text,text) to service_role;
commit;
