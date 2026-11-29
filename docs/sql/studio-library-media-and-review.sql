create function public.studio_library_upload_begin(p_user uuid,p_id uuid,p_kind text,p_mime text,p_bytes bigint,p_identity text,p_face boolean,p_voice boolean)
returns uuid language plpgsql security invoker set search_path to '' as $$
begin
 if p_user is null or p_id is null or p_face is null or p_voice is null or p_identity not in ('self','authorized_person','original_or_licensed') then raise exception 'invalid_media_declaration';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,2));
 if (select count(*) from public.model_media_assets where user_id=p_user and model_id='library-asset')>=100 or coalesce((select sum(bytes) from public.model_media_assets where user_id=p_user and model_id='library-asset'),0)+p_bytes>500000000 then raise exception 'library_upload_quota';end if;
 insert into public.model_media_assets(id,user_id,model_id,kind,mime,bytes,object_key,state) values(p_id,p_user,'library-asset',p_kind,p_mime,p_bytes,p_user::text||'/'||p_id::text||'/original','quarantined');
 insert into public.studio_library_permissions(media_id,user_id,identity_kind,face_allowed,voice_allowed) values(p_id,p_user,p_identity,p_face,p_voice);
 return p_id;
end $$;
revoke all on function public.studio_library_upload_begin(uuid,uuid,text,text,bigint,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.studio_library_upload_begin(uuid,uuid,text,text,bigint,text,boolean,boolean) to service_role;
create function public.studio_library_media_attach(p_user uuid,p_item uuid,p_expected integer,p_media uuid[])
returns integer language plpgsql security invoker set search_path to '' as $$
declare a public.studio_library_items%rowtype; v integer; snap jsonb;
begin
 select * into a from public.studio_library_items where id=p_item and user_id=p_user and archived_at is null for update;
 if not found or a.latest_version is distinct from p_expected or p_expected>=100 then raise exception 'library_version_conflict';end if;
 if p_media is null or cardinality(p_media)>20 or cardinality(p_media)<>(select count(distinct m) from unnest(p_media) m) then raise exception 'invalid_library_media';end if;
 if exists(select 1 from unnest(p_media) m left join public.model_media_assets media on media.id=m and media.user_id=p_user and media.model_id='library-asset' and media.state='verified' left join public.studio_library_permissions perm on perm.media_id=m and perm.user_id=p_user where media.id is null or perm.media_id is null or perm.status in ('rejected','revoked') or (a.kind='voice' and media.kind<>'audio') or (a.kind='character' and media.kind='audio' and not perm.voice_allowed)) then raise exception 'library_media_not_verified';end if;
 select snapshot into snap from public.studio_library_versions where item_id=p_item and user_id=p_user and version=p_expected;
 if not found then raise exception 'library_version_missing';end if;
 v:=p_expected+1;
 insert into public.studio_library_versions(item_id,user_id,version,snapshot) values(p_item,p_user,v,snap);
 insert into public.studio_library_media_links(item_id,user_id,version,media_id,ordinal) select p_item,p_user,v,m,(ord-1)::int from unnest(p_media) with ordinality x(m,ord);
 update public.studio_library_items set latest_version=v,updated_at=now() where id=p_item and user_id=p_user;
 return v;
end $$;
revoke all on function public.studio_library_media_attach(uuid,uuid,integer,uuid[]) from public,anon,authenticated;
grant execute on function public.studio_library_media_attach(uuid,uuid,integer,uuid[]) to service_role;
-- Record permission review, not a biometric verification claim.
create function public.studio_library_permission_review(p_media uuid,p_reviewer text,p_status text,p_note text)
returns boolean language plpgsql security invoker set search_path to '' as $$
begin
 if p_status not in ('verified','rejected','revoked') or p_reviewer is null or length(btrim(p_reviewer))<3 or p_note is null or length(btrim(p_note)) not between 10 and 1000 then raise exception 'review_evidence_required';end if;
 update public.studio_library_permissions perm set status=p_status,reviewed_at=now(),reviewer=p_reviewer,review_note=btrim(p_note)
 where perm.media_id=p_media and (perm.status='pending' or (perm.status='verified' and p_status='revoked'))
 and exists(select 1 from public.model_media_assets media where media.id=p_media and media.user_id=perm.user_id and media.model_id='library-asset' and (p_status<>'verified' or media.state='verified'));
 return found;
end $$;
revoke all on function public.studio_library_permission_review(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_library_permission_review(uuid,text,text,text) to service_role;