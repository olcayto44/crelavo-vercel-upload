-- Temporary single-attempt production pilot. Drop this index only after explicit full release acceptance.
create unique index studio_video_live_single_pilot_attempt on public.studio_video_live_attempts((1));
create or replace function public.studio_video_live_enqueue(p_user uuid,p_id uuid,p_quote text,p_tariff text,p_pack text,p_duration int,p_aspect text,p_prompt text,p_request text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; l public.studio_video_live_releases%rowtype; t public.studio_video_live_tariffs%rowtype;
begin
 if p_request is null or p_request !~ '^[a-f0-9]{64}$' then raise exception 'video_request_hash_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-owner-pilot-v1',0));
 if p_tariff='magi2-owner-pilot-v1' and (p_duration<>4 or p_pack<>'controlled_1080p_video_test' or exists(select 1 from public.studio_video_live_attempts where reservation_id<>p_id) or exists(select 1 from public.studio_video_live_reservations where id<>p_id and state in ('reserved','reconcile_required','settled'))) then raise exception 'video_single_pilot_limit';end if;
 -- A duplicate client approval must never extend the original dispatch deadline.
 select * into t from public.studio_video_live_tariffs where version=p_tariff and pack_id=p_pack and enabled for share;
 if not found then raise exception 'video_tariff_unapproved';end if;
 r:=public.studio_video_live_reserve(p_user,p_id,p_quote,p_tariff,p_pack,p_duration,p_aspect,p_prompt);
 if r->>'state'<>'reserved' then return r;end if;
 insert into public.studio_video_live_releases(reservation_id,user_id,quote_hash,request_hash,max_micro_usd,evidence_ref,expires_at)
 values(p_id,p_user,p_quote,p_request,t.max_micro_usd,t.evidence_ref,now()+interval '15 minutes') on conflict(reservation_id) do nothing;
 select * into l from public.studio_video_live_releases where reservation_id=p_id;
 if (l.user_id,l.quote_hash,l.request_hash) is distinct from (p_user,p_quote,p_request) then raise exception 'video_release_conflict';end if;
 return r||jsonb_build_object('queued',true);
end $$;
revoke all on function public.studio_video_live_enqueue(uuid,uuid,text,text,text,int,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_video_live_enqueue(uuid,uuid,text,text,text,int,text,text,text) to service_role;

