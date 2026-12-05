-- Resolve only explicit version-pinned, permission-verified normal Studio reference selections.
create function public.studio_video_resolve_reference(p_user uuid,p_item uuid,p_version int,p_media uuid)
returns table(item_id uuid,version int,role text,media_id uuid,kind text,mime text,bytes bigint,object_key text,sha256 text,duration_ms int)
language sql stable security invoker set search_path='' as $$
 select i.id,i.latest_version,i.kind,m.id,m.kind,m.mime,m.bytes,m.object_key,m.sha256,m.duration_ms
 from public.studio_library_items i
 join public.studio_library_media_links l on l.item_id=i.id and l.user_id=i.user_id and l.version=i.latest_version and l.media_id=p_media
 join public.model_media_assets m on m.id=l.media_id and m.user_id=i.user_id and m.state='verified' and m.model_id='magi-2' and m.sha256 ~ '^[a-f0-9]{64}$'
 join public.studio_library_permissions r on r.media_id=m.id and r.user_id=i.user_id and r.status='verified'
 where i.id=p_item and i.user_id=p_user and i.latest_version=p_version and i.archived_at is null
 and ((i.kind='character' and m.kind in ('image','video') and r.face_allowed and (m.kind='image' or r.voice_allowed))
 or (i.kind='voice' and m.kind='audio' and r.voice_allowed)
 or (i.kind in ('object','environment') and m.kind='image' and r.identity_kind='original_or_licensed' and not r.face_allowed and not r.voice_allowed));
$$;
revoke all on function public.studio_video_resolve_reference(uuid,uuid,int,uuid) from public,anon,authenticated;
grant execute on function public.studio_video_resolve_reference(uuid,uuid,int,uuid) to service_role;
