-- Isolated acceptance only. No provider dispatch, wallet mutation or production activation.
create table public.studio_character_voice_bindings (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 project_id uuid not null references public.studio_projects(id) on delete restrict,
 character_item uuid not null, character_version integer not null check(character_version>0),
 voice_item uuid not null, voice_version integer not null check(voice_version>0),
 character_media uuid not null references public.model_media_assets(id),
 voice_media uuid not null references public.model_media_assets(id),
 character_sha text not null check(character_sha ~ '^[0-9a-f]{64}$'),
 voice_sha text not null check(voice_sha ~ '^[0-9a-f]{64}$'),
 character_reviewed_at timestamptz not null, voice_reviewed_at timestamptz not null,
 approval_hash text not null check(approval_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 unique(user_id,project_id,approval_hash),
 foreign key(character_item,user_id,character_version) references public.studio_library_versions(item_id,user_id,version),
 foreign key(voice_item,user_id,voice_version) references public.studio_library_versions(item_id,user_id,version)
);
alter table public.studio_character_voice_bindings enable row level security;
revoke all on public.studio_character_voice_bindings from public,anon,authenticated;
grant select,insert on public.studio_character_voice_bindings to service_role;
-- Use existing library ownership, verified media and reviewed usage permission; no guessed provider identity.
create function public.studio_resolve_character_voice_reference(p_user uuid,p_item uuid,p_version integer,p_media uuid,p_kind text)
returns table(sha256 text,reviewed_at timestamptz) language sql security invoker set search_path='' as $$
 select m.sha256,r.reviewed_at
 from public.studio_library_items i
 join public.studio_library_media_links l on l.item_id=i.id and l.user_id=i.user_id and l.version=i.latest_version and l.media_id=p_media
 join public.model_media_assets m on m.id=l.media_id and m.user_id=i.user_id and m.state='verified'
 join public.studio_library_permissions r on r.media_id=m.id and r.user_id=i.user_id and r.status='verified'
 where i.id=p_item and i.user_id=p_user and i.kind=p_kind and i.latest_version=p_version and i.archived_at is null
 and ((p_kind='character' and m.kind='image' and r.face_allowed) or (p_kind='voice' and m.kind='audio' and r.voice_allowed))
 and r.reviewed_at is not null and m.sha256 ~ '^[a-f0-9]{64}$';
$$;
create function public.studio_bind_character_voice(p_user uuid,p_project uuid,p_character uuid,p_cversion integer,p_cmedia uuid,p_voice uuid,p_vversion integer,p_vmedia uuid,p_approval text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare c record; v record; binding uuid;
begin
 if p_approval is null or p_approval !~ '^[0-9a-f]{64}$' or not exists(select 1 from public.studio_projects where id=p_project and user_id=p_user and category in ('avatar','talking_video','ai_agent','video','virtual_model_studio','campaign','lip_sync')) then raise exception 'character_project_unverified'; end if;
 select * into c from public.studio_resolve_character_voice_reference(p_user,p_character,p_cversion,p_cmedia,'character');
 if not found then raise exception 'character_reference_unverified'; end if;
 select * into v from public.studio_resolve_character_voice_reference(p_user,p_voice,p_vversion,p_vmedia,'voice');
 if not found then raise exception 'voice_reference_unverified'; end if;
 insert into public.studio_character_voice_bindings(user_id,project_id,character_item,character_version,character_media,character_sha,character_reviewed_at,voice_item,voice_version,voice_media,voice_sha,voice_reviewed_at,approval_hash)
 values(p_user,p_project,p_character,p_cversion,p_cmedia,c.sha256,c.reviewed_at,p_voice,p_vversion,p_vmedia,v.sha256,v.reviewed_at,p_approval)
 on conflict(user_id,project_id,approval_hash) do nothing returning id into binding;
 if binding is null then
 select id into binding from public.studio_character_voice_bindings where user_id=p_user and project_id=p_project and approval_hash=p_approval and character_item=p_character and character_version=p_cversion and character_media=p_cmedia and character_sha=c.sha256 and character_reviewed_at=c.reviewed_at and voice_item=p_voice and voice_version=p_vversion and voice_media=p_vmedia and voice_sha=v.sha256 and voice_reviewed_at=v.reviewed_at;
 if not found then raise exception 'character_binding_approval_conflict'; end if;
 end if;
 return binding;
end $$;
create function public.studio_get_character_voice_binding(p_user uuid,p_project uuid,p_binding uuid,p_approval text)
returns table(character_media uuid,character_sha text,character_version integer,voice_media uuid,voice_sha text,voice_version integer)
language sql security invoker set search_path='' as $$
 select b.character_media,b.character_sha,b.character_version,b.voice_media,b.voice_sha,b.voice_version
 from public.studio_character_voice_bindings b join public.studio_projects p on p.id=b.project_id and p.user_id=b.user_id
 cross join lateral public.studio_resolve_character_voice_reference(b.user_id,b.character_item,b.character_version,b.character_media,'character') c
 cross join lateral public.studio_resolve_character_voice_reference(b.user_id,b.voice_item,b.voice_version,b.voice_media,'voice') v
 where b.id=p_binding and b.user_id=p_user and b.project_id=p_project and b.approval_hash=p_approval and c.sha256=b.character_sha and c.reviewed_at=b.character_reviewed_at and v.sha256=b.voice_sha and v.reviewed_at=b.voice_reviewed_at;
$$;
revoke all on function public.studio_resolve_character_voice_reference(uuid,uuid,integer,uuid,text),public.studio_bind_character_voice(uuid,uuid,uuid,integer,uuid,uuid,integer,uuid,text),public.studio_get_character_voice_binding(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.studio_resolve_character_voice_reference(uuid,uuid,integer,uuid,text),public.studio_bind_character_voice(uuid,uuid,uuid,integer,uuid,uuid,integer,uuid,text),public.studio_get_character_voice_binding(uuid,uuid,uuid,text) to service_role;
