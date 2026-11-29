-- Private asset library metadata; existing model_media_assets must be installed first.
create table public.studio_library_items (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 kind text not null check(kind in ('character','voice','environment','object','style','motion','sound')),
 name text not null check(length(btrim(name)) between 1 and 120), latest_version integer not null default 1 check(latest_version>0),
 favorite boolean not null default false, archived_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,user_id)
);
create index studio_library_owner_kind_idx on public.studio_library_items(user_id,kind,updated_at desc);
create table public.studio_library_versions (
 item_id uuid not null,user_id uuid not null,version integer not null check(version>0),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=16000),
 created_at timestamptz not null default now(),primary key(item_id,version),unique(item_id,user_id,version),
 foreign key(item_id,user_id) references public.studio_library_items(id,user_id) on delete restrict
);
create table public.studio_library_media_links (
 item_id uuid not null,user_id uuid not null,version integer not null,media_id uuid not null references public.model_media_assets(id) on delete restrict,
 ordinal integer not null check(ordinal between 0 and 19),primary key(item_id,version,media_id),unique(item_id,version,ordinal),
 foreign key(item_id,user_id,version) references public.studio_library_versions(item_id,user_id,version) on delete restrict
);
create index studio_library_links_media_idx on public.studio_library_media_links(media_id);
alter table public.studio_library_items enable row level security;
alter table public.studio_library_versions enable row level security;
alter table public.studio_library_media_links enable row level security;
revoke all on public.studio_library_items,public.studio_library_versions,public.studio_library_media_links from public,anon,authenticated;
grant select,insert,update on public.studio_library_items to service_role;
grant select,insert on public.studio_library_versions,public.studio_library_media_links to service_role;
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
 insert into public.studio_library_media_links(item_id,user_id,version,media_id,ordinal) select a.id,p_user,v,m,(ord-1)::int from unnest(p_media) with ordinality x(m,ord);
 return jsonb_build_object('id',a.id,'version',v);
end $function$

;
revoke all on function public.studio_library_save(uuid,uuid,integer,text,text,jsonb,uuid[]) from public,anon,authenticated;
grant execute on function public.studio_library_save(uuid,uuid,integer,text,text,jsonb,uuid[]) to service_role;