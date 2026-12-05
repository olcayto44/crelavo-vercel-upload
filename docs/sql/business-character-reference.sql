
-- Version-pinned visual influencer reference. No face/voice cloning or provider transfer.
create function public.business_resolve_character_image(p_user uuid,p_workspace uuid,p_character uuid,p_media uuid)
returns table(media_id uuid,sha256 text,version integer) language plpgsql security invoker set search_path='' as $$
begin
 return query select m.id,m.sha256,c.version
 from public.business_brand_characters c
 join public.business_brand_workspaces w on w.id=c.workspace_id and w.user_id=c.user_id and w.archived_at is null
 join public.studio_library_items i on i.id=c.item_id and i.user_id=c.user_id and i.kind='character' and i.latest_version=c.version and i.archived_at is null
 join public.studio_library_media_links l on l.item_id=i.id and l.user_id=i.user_id and l.version=c.version and l.media_id=p_media
 join public.model_media_assets m on m.id=l.media_id and m.user_id=c.user_id and m.kind='image' and m.state='verified' and m.sha256 ~ '^[a-f0-9]{64}$'
 join public.studio_library_permissions r on r.media_id=m.id and r.user_id=c.user_id and r.status='verified' and r.face_allowed and r.identity_kind in ('self','authorized_person','original_or_licensed')
 where c.id=p_character and c.workspace_id=p_workspace and c.user_id=p_user and c.archived_at is null
 and (select count(*) from public.business_creative_terms t where t.user_id=p_user and t.status='active' and t.starts_at<=now() and t.ends_at>now())=1
 and exists(select 1 from public.business_creative_terms t where t.user_id=p_user and t.status='active' and t.starts_at<=now() and t.ends_at>now() and t.package_id in ('growth','premium'));
 if not found then raise exception 'character_reference_unverified';end if;
end $$;
revoke all on function public.business_resolve_character_image(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_resolve_character_image(uuid,uuid,uuid,uuid) to service_role;
