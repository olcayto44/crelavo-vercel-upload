begin;
alter table public.studio_video_live_reservations add column if not exists audio_reference_id uuid,add column if not exists audio_reference_sha256 text;
alter table public.studio_video_live_reservations add constraint video_live_audio_reference_pair check ((audio_reference_id is null and audio_reference_sha256 is null) or (audio_reference_id is not null and audio_reference_sha256 is not null and audio_reference_sha256~'^[a-f0-9]{64}$' and tariff_version='magi2-customer-v1' and duration=4));
-- No direct browser execution. Bind the exact approved reference in the existing wallet transaction.
create function public.studio_video_live_audio_enqueue(p_user uuid,p_id uuid,p_quote text,p_pack text,p_aspect text,p_prompt text,p_request text,p_ref uuid,p_sha text)
returns jsonb language plpgsql security invoker set search_path='' as $f$
declare existing public.studio_video_live_reservations%rowtype; outcome jsonb;
begin
 if p_user is null or p_id is null or p_ref is null or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' then raise exception 'video_audio_reference_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-owner-pilot-v1',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-customer-dispatch-v1',0));
 select * into existing from public.studio_video_live_reservations where id=p_id for update;
 if found and (existing.user_id is distinct from p_user or existing.quote_hash is distinct from p_quote or existing.audio_reference_id is distinct from p_ref or existing.audio_reference_sha256 is distinct from p_sha) then raise exception 'video_audio_reference_conflict';end if;
 if not found and not exists(select 1 from public.studio_assets a join public.studio_projects s on s.id=a.project_id and s.user_id=p_user and s.category='elements' join storage.buckets b on b.id=a.bucket_id and not b.public where a.id=p_ref and a.user_id=p_user and a.kind='reference' and a.bucket_id='studio-private' and a.metadata->'permission'='true'::jsonb and a.metadata->>'referenceKind'='voice' and a.content_type in ('audio/mpeg','audio/wav') and a.byte_size between 1 and 4194304) then raise exception 'video_audio_reference_invalid';end if;
 outcome:=public.studio_video_live_enqueue(p_user,p_id,p_quote,'magi2-customer-v1',p_pack,4,p_aspect,p_prompt,p_request);
 if outcome->>'state'='reserved' then
 update public.studio_video_live_reservations set audio_reference_id=p_ref,audio_reference_sha256=p_sha where id=p_id and user_id=p_user and state='reserved' and (audio_reference_id is null or (audio_reference_id=p_ref and audio_reference_sha256=p_sha));
 if not found then raise exception 'video_audio_reference_conflict';end if;
 end if;
 return outcome;
end $f$;
revoke all on function public.studio_video_live_audio_enqueue(uuid,uuid,text,text,text,text,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_video_live_audio_enqueue(uuid,uuid,text,text,text,text,text,uuid,text) to service_role;
-- Explicit defense in depth: never permit a client to access temporary transfer objects.
create policy studio_magi_audio_transfer_server_only on storage.objects as restrictive for all to anon,authenticated using (bucket_id<>'studio-private' or split_part(name,'/',1)<>'_magi_audio_transfer') with check (bucket_id<>'studio-private' or split_part(name,'/',1)<>'_magi_audio_transfer');
commit;
