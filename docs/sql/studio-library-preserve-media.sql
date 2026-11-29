CREATE OR REPLACE FUNCTION public.studio_library_save(p_user uuid, p_item uuid, p_expected_version integer, p_kind text, p_name text, p_snapshot jsonb, p_media uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a public.studio_library_items%rowtype; v integer; n integer;
begin
 if p_user is null or p_kind is null or p_kind not in ('character','voice','environment','object','style','motion','sound') or p_name is null or length(btrim(p_name)) not between 1 and 120 or p_snapshot is null or jsonb_typeof(p_snapshot)<>'object' or octet_length(p_snapshot::text)>16000 or p_media is null or cardinality(p_media)>20 then raise exception 'invalid_library_input';end if;
 if cardinality(p_media)<>(select count(distinct m) from unnest(p_media) m) then raise exception 'invalid_library_media';end if;
 if exists(select 1 from unnest(p_media) m left join public.model_media_assets media on media.id=m and media.user_id=p_user and media.state='verified' where media.id is null) then raise exception 'library_media_not_verified';end if;
 -- Human face/voice authorization is a separate server-verified workflow. No personal media attachment until it is enabled.
 if p_kind in ('character','voice') and cardinality(p_media)>0 then raise exception 'identity_consent_workflow_required';end if;
 if p_item is null then
  if p_expected_version<>0 then raise exception 'library_version_conflict';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
  if (select count(*) from public.studio_library_items where user_id=p_user)>=500 then raise exception 'library_limit';end if;
  insert into public.studio_library_items(user_id,kind,name) values(p_user,p_kind,btrim(p_name)) returning * into a;
  v:=1;
 else
  select * into a from public.studio_library_items where id=p_item and user_id=p_user and archived_at is null for update;
  if not found or a.latest_version is distinct from p_expected_version or a.kind<>p_kind then raise exception 'library_version_conflict';end if;
  if a.latest_version>=100 then raise exception 'library_version_limit';end if;
  v:=a.latest_version+1;
  update public.studio_library_items set latest_version=v,name=btrim(p_name),updated_at=now() where id=a.id and user_id=p_user;
 end if;
 insert into public.studio_library_versions(item_id,user_id,version,snapshot) values(a.id,p_user,v,p_snapshot);
 if p_item is not null and cardinality(p_media)=0 then
 insert into public.studio_library_media_links(item_id,user_id,version,media_id,ordinal)
 select a.id,p_user,v,link.media_id,link.ordinal from public.studio_library_media_links link where link.item_id=a.id and link.user_id=p_user and link.version=p_expected_version;
 else
 insert into public.studio_library_media_links(item_id,user_id,version,media_id,ordinal) select a.id,p_user,v,m,(ord-1)::int from unnest(p_media) with ordinality x(m,ord);
 end if;
 return jsonb_build_object('id',a.id,'version',v);
end $function$
