-- Live infrastructure only. No test assets or wallets copied. All media tariffs remain disabled by CHECK; no production dispatch enabled.
-- Test-only foundation: no user-facing upload, paid dispatch or ledger changes.
-- Review existing storage policies and global upload cap before production rollout.

create table public.model_media_assets (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 model_id text not null check (model_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
 kind text not null check (kind in ('image','video','audio')),
 mime text not null,
 bytes bigint not null check (bytes > 0 and bytes <= 50000000),
 object_key text not null unique check (object_key = user_id::text || '/' || id::text || '/original'),
 state text not null default 'quarantined' check (state in ('quarantined','verified','rejected')),
 sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
 duration_ms integer check (duration_ms > 0 and duration_ms <= 30000),
 created_at timestamptz not null default now(),
 check ((kind='image' and mime in ('image/jpeg','image/png','image/webp') and bytes < 30000000 and duration_ms is null)
 or (kind='video' and mime in ('video/mp4','video/quicktime'))
 or (kind='audio' and mime in ('audio/mpeg','audio/wav') and bytes < 15000000)),
 check (state <> 'verified' or (sha256 is not null and (kind='image' or (duration_ms is not null and duration_ms between 2000 and 30000))))
);
alter table public.model_media_assets enable row level security;
revoke all on public.model_media_assets from public, anon, authenticated;
grant select,insert,update on public.model_media_assets to service_role;
create index model_media_assets_owner_created on public.model_media_assets(user_id,created_at desc);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('model-original-quarantine','model-original-quarantine',false,50000000,array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime','audio/mpeg','audio/wav']);
-- Reference library: immutable versions, explicit owner-bound asset links and reviewed permissions.
alter table public.model_media_assets add constraint model_media_assets_owner_unique unique(id,user_id);
create table public.studio_library_items (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 kind text not null check(kind in ('character','voice','environment','object','style','motion','sound')),
 name text not null check(length(btrim(name)) between 1 and 120), latest_version integer not null default 1 check(latest_version>0),
 favorite boolean not null default false, archived_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(id,user_id)
);
create table public.studio_library_versions (
 item_id uuid not null,user_id uuid not null,version integer not null check(version>0),snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=16000),
 created_at timestamptz not null default now(), primary key(item_id,version),unique(item_id,user_id,version),
 foreign key(item_id,user_id) references public.studio_library_items(id,user_id) on delete restrict
);
create table public.studio_library_media_links (
 item_id uuid not null,user_id uuid not null,version integer not null,media_id uuid not null,ordinal integer not null check(ordinal between 0 and 19),
 primary key(item_id,version,media_id), unique(item_id,version,ordinal),
 foreign key(item_id,user_id,version) references public.studio_library_versions(item_id,user_id,version) on delete restrict,
 foreign key(media_id,user_id) references public.model_media_assets(id,user_id) on delete restrict
);
create table public.studio_library_permissions (
 media_id uuid primary key,user_id uuid not null references auth.users(id) on delete restrict,
 identity_kind text not null check(identity_kind in ('self','authorized_person','original_or_licensed')),
 status text not null default 'pending' check(status in ('pending','verified','rejected','revoked')),
 declared_at timestamptz not null default now(),face_allowed boolean not null default false,voice_allowed boolean not null default false,
 reviewed_at timestamptz,reviewer text,review_note text check(length(review_note)<=1000),
 foreign key(media_id,user_id) references public.model_media_assets(id,user_id) on delete restrict,
 check(status<>'verified' or (reviewed_at is not null and reviewer is not null and review_note is not null and length(btrim(review_note))>=10))
);
alter table public.studio_library_items enable row level security;
alter table public.studio_library_versions enable row level security;
alter table public.studio_library_media_links enable row level security;
alter table public.studio_library_permissions enable row level security;
revoke all on public.studio_library_items,public.studio_library_versions,public.studio_library_media_links,public.studio_library_permissions from public,anon,authenticated,service_role;
grant select,insert,update on public.studio_library_items,public.studio_library_permissions to service_role;
grant select,insert on public.studio_library_versions,public.studio_library_media_links to service_role;
create index studio_library_items_owner_recent on public.studio_library_items(user_id,updated_at desc);
create policy model_original_quarantine_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'model-original-quarantine') with check(bucket_id<>'model-original-quarantine');

CREATE OR REPLACE FUNCTION public.studio_library_media_attach(p_user uuid, p_item uuid, p_expected integer, p_media uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.studio_library_permission_review(p_media uuid, p_reviewer text, p_status text, p_note text)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if p_status not in ('verified','rejected','revoked') or p_reviewer is null or length(btrim(p_reviewer))<3 or p_note is null or length(btrim(p_note)) not between 10 and 1000 then raise exception 'review_evidence_required';end if;
 update public.studio_library_permissions perm set status=p_status,reviewed_at=now(),reviewer=p_reviewer,review_note=btrim(p_note)
 where perm.media_id=p_media and (perm.status='pending' or (perm.status='verified' and p_status='revoked'))
 and exists(select 1 from public.model_media_assets media where media.id=p_media and media.user_id=perm.user_id and media.model_id='library-asset' and (p_status<>'verified' or media.state='verified'));
 return found;
end $function$;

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
end $function$;

CREATE OR REPLACE FUNCTION public.studio_library_upload_begin(p_user uuid, p_id uuid, p_kind text, p_mime text, p_bytes bigint, p_identity text, p_face boolean, p_voice boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if p_user is null or p_id is null or p_face is null or p_voice is null or p_identity not in ('self','authorized_person','original_or_licensed') then raise exception 'invalid_media_declaration';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,2));
 if (select count(*) from public.model_media_assets where user_id=p_user and model_id='library-asset')>=100 or coalesce((select sum(bytes) from public.model_media_assets where user_id=p_user and model_id='library-asset'),0)+p_bytes>500000000 then raise exception 'library_upload_quota';end if;
 insert into public.model_media_assets(id,user_id,model_id,kind,mime,bytes,object_key,state) values(p_id,p_user,'library-asset',p_kind,p_mime,p_bytes,p_user::text||'/'||p_id::text||'/original','quarantined');
 insert into public.studio_library_permissions(media_id,user_id,identity_kind,face_allowed,voice_allowed) values(p_id,p_user,p_identity,p_face,p_voice);
 return p_id;
end $function$;

revoke all on function public.studio_library_media_attach(uuid,uuid,integer,uuid[]),public.studio_library_permission_review(uuid,text,text,text),public.studio_library_save(uuid,uuid,integer,text,text,jsonb,uuid[]),public.studio_library_upload_begin(uuid,uuid,text,text,bigint,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.studio_library_media_attach(uuid,uuid,integer,uuid[]),public.studio_library_permission_review(uuid,text,text,text),public.studio_library_save(uuid,uuid,integer,text,text,jsonb,uuid[]),public.studio_library_upload_begin(uuid,uuid,text,text,bigint,text,boolean,boolean) to service_role;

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

-- Isolated test DB only. No activation, dispatch or live wallet changes.
create table public.studio_media_live_tariffs (
 version text not null, operation text not null check(operation in ('narration','avatar_video','audio_lipsync','video_translate')),
 credits integer not null check(credits between 1 and 100000), max_micro_usd integer not null check(max_micro_usd between 1 and 10000000),
 enabled boolean not null default false check(not enabled), primary key(version,operation)
);
create table public.studio_media_live_jobs (
 id uuid primary key, user_id uuid not null references public.profiles(id), project_id uuid not null references public.studio_projects(id),
 operation text not null, tariff_version text not null, approval_hash text not null check(approval_hash ~ '^[a-f0-9]{64}$'),
 identity_binding uuid references public.studio_character_voice_bindings(id),
 credits integer not null check(credits>0), max_micro_usd integer not null check(max_micro_usd>0),
 state text not null default 'approved' check(state in ('approved','reserved','claimed','artifact_review','reconcile_required','settled','released')),
 credit_period jsonb, provider_request_id text, artifact_sha text check(artifact_sha ~ '^[a-f0-9]{64}$'), artifact_bytes bigint check(artifact_bytes between 32 and 50000000), artifact_path text,
 foreign key(tariff_version,operation) references public.studio_media_live_tariffs(version,operation),
 unique(operation,provider_request_id)
);
create unique index studio_media_live_active on public.studio_media_live_jobs(project_id) where state in ('approved','reserved','claimed','artifact_review','reconcile_required');
create table public.studio_media_live_costs (
 job_id uuid primary key references public.studio_media_live_jobs(id), provider_request_id text not null,
 artifact_sha text not null check(artifact_sha ~ '^[a-f0-9]{64}$'), evidence_ref text not null unique,
 actual_micro_usd integer not null check(actual_micro_usd between 0 and 100000000),
 source text not null check(source in ('reviewed_provider_usage','reviewed_provider_invoice'))
);
alter table public.studio_media_live_tariffs enable row level security;
alter table public.studio_media_live_jobs enable row level security;
alter table public.studio_media_live_costs enable row level security;
revoke all on public.studio_media_live_tariffs,public.studio_media_live_jobs,public.studio_media_live_costs from public,anon,authenticated;
grant select,insert,update on public.studio_media_live_tariffs,public.studio_media_live_jobs to service_role;
grant select,insert on public.studio_media_live_costs to service_role;
create function public.studio_media_live_transition(p_user uuid,p_job uuid,p_approval text,p_action text)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.studio_media_live_jobs%rowtype; t public.studio_media_live_tariffs%rowtype; w public.credit_balances%rowtype; e public.studio_media_live_costs%rowtype;
 n integer; k integer; rr integer; cc integer; bb integer; tt integer; period jsonb; expected_path text;
begin
 if p_action is null or p_action not in ('reserve','claim','settle','release') then return 'denied';end if;
 select * into j from public.studio_media_live_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or not exists(select 1 from public.studio_projects p where p.id=j.project_id and p.user_id=p_user and ((j.operation='narration' and p.category in ('voice_clone','avatar','talking_video','video')) or (j.operation='avatar_video' and p.category in ('avatar','talking_video','virtual_model_studio')) or (j.operation in ('audio_lipsync','video_translate') and p.category='lip_sync'))) then return 'denied';end if;
 if j.state in ('settled','released') then return case when j.state='settled' and p_action='settle' then 'already_settled' when j.state='released' and p_action='release' then 'already_released' else 'denied' end;end if;
 if p_action='reserve' and j.state<>'approved' or p_action='claim' and j.state<>'reserved' or p_action='settle' and j.state<>'artifact_review' or p_action='release' and j.state<>'reserved' then return 'denied';end if;
 if p_action in ('reserve','claim','settle') and j.identity_binding is not null and not exists(select 1 from public.studio_get_character_voice_binding(p_user,j.project_id,j.identity_binding,j.approval_hash)) then return 'identity_review_required';end if;
 if p_action in ('reserve','claim') then
 select * into t from public.studio_media_live_tariffs where version=j.tariff_version and operation=j.operation for share;
 if not found or not t.enabled or t.credits<>j.credits or t.max_micro_usd<>j.max_micro_usd then return 'tariff_disabled';end if;end if;
 if p_action='settle' then
 expected_path:=p_user::text||'/'||j.project_id::text||'/'||j.id::text||'/'||j.artifact_sha||(case when j.operation='narration' then '.mp3' else '.mp4' end);
 if j.provider_request_id is null or j.artifact_sha is null or j.artifact_bytes is null or j.artifact_path is distinct from expected_path then return 'artifact_review_required';end if;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and b.public=false where o.bucket_id='studio-media-results-private' and o.name=expected_path and o.metadata->>'size'=j.artifact_bytes::text and o.metadata->>'mimetype'=case when j.operation='narration' then 'audio/mpeg' else 'video/mp4' end) then return 'artifact_review_required';end if;
 select * into e from public.studio_media_live_costs where job_id=j.id;
 if not found or e.provider_request_id is distinct from j.provider_request_id or e.artifact_sha is distinct from j.artifact_sha then return 'cost_review_required';end if;
 if e.actual_micro_usd>j.max_micro_usd then update public.studio_media_live_jobs set state='reconcile_required' where id=j.id;return 'reconcile_required';end if;
 end if;
 if p_action='release' and (j.provider_request_id is not null or j.artifact_sha is not null) then return 'denied';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<0 or w.balance<w.reserved or w.balance<>w.current_subscription_credits+w.rolled_over_credits+w.bonus_credits+w.topup_credits or least(w.current_subscription_credits,w.rolled_over_credits,w.bonus_credits,w.topup_credits)<0 or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now()) or (w.topup_credits>0 and w.topup_expires_at is not null and w.topup_expires_at<=now()) then return 'wallet_review_required';end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 if p_action<>'reserve' and (w.reserved<j.credits or j.credit_period is distinct from period) then return 'wallet_review_required';end if;
 if p_action='reserve' then
 if w.balance-w.reserved<j.credits then return 'insufficient_credits';end if;
 update public.credit_balances set reserved=reserved+j.credits,updated_at=now() where user_id=p_user;
 update public.studio_media_live_jobs set state='reserved',credit_period=period where id=j.id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'reserve',j.credits,'studio-media-live:'||j.id::text);return 'reserved';
 elsif p_action='claim' then update public.studio_media_live_jobs set state='claimed' where id=j.id;return 'claimed';
 elsif p_action='release' then
 update public.credit_balances set reserved=reserved-j.credits,updated_at=now() where user_id=p_user;
 update public.studio_media_live_jobs set state='released' where id=j.id;
 return 'released';
 end if;
 n:=j.credits;rr:=w.rolled_over_credits;cc:=w.current_subscription_credits;bb:=w.bonus_credits;tt:=w.topup_credits;
 k:=least(n,rr);rr:=rr-k;n:=n-k;k:=least(n,cc);cc:=cc-k;n:=n-k;k:=least(n,bb);bb:=bb-k;n:=n-k;k:=least(n,tt);tt:=tt-k;n:=n-k;
 if n<>0 then return 'wallet_review_required';end if;
 update public.credit_balances set balance=balance-j.credits,reserved=reserved-j.credits,rolled_over_credits=rr,current_subscription_credits=cc,bonus_credits=bb,topup_credits=tt,updated_at=now() where user_id=p_user;
 update public.studio_media_live_jobs set state='settled' where id=j.id;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'spend',j.credits,'studio-media-live:'||j.id::text);return 'settled';
end; $$;
revoke all on function public.studio_media_live_transition(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.studio_media_live_transition(uuid,uuid,text,text) to service_role;

-- Isolated only; durable one-attempt journal. Trusted service stores the reviewed
-- request hash before claim. No provider calls and no live wallet activation.
create table public.studio_media_dispatch_attempts (
 job_id uuid primary key references public.studio_media_live_jobs(id),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 provider text not null check(provider in ('heygen','elevenlabs')),
 state text not null default 'prepared' check(state in ('prepared','claimed','accepted','reconcile_required')),
 provider_request_id text check(provider_request_id ~ '^[A-Za-z0-9_-]{1,160}$'),
 claimed_at timestamptz, receipt_at timestamptz,
 unique(provider,provider_request_id),
 check((state='accepted')=(provider_request_id is not null)),
 check(state='prepared' or claimed_at is not null)
);
alter table public.studio_media_dispatch_attempts enable row level security;
revoke all on public.studio_media_dispatch_attempts from public,anon,authenticated;
grant select,insert,update on public.studio_media_dispatch_attempts to service_role;
create function public.studio_media_claim_dispatch(p_user uuid,p_job uuid,p_approval text,p_hash text,p_provider text)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare j public.studio_media_live_jobs%rowtype; a public.studio_media_dispatch_attempts%rowtype;
begin
 select * into j from public.studio_media_live_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or j.state<>'reserved' or p_hash is null or p_provider is null then return false;end if;
 if (j.operation='narration' and p_provider<>'elevenlabs') or (j.operation<>'narration' and p_provider<>'heygen') then return false;end if;
 select * into a from public.studio_media_dispatch_attempts where job_id=p_job for update;
 if not found or a.state<>'prepared' or a.request_hash is distinct from p_hash or a.provider is distinct from p_provider then return false;end if;
 if public.studio_media_live_transition(p_user,p_job,p_approval,'claim')<>'claimed' then return false;end if;
 update public.studio_media_dispatch_attempts set state='claimed',claimed_at=now() where job_id=p_job;
 return true;
end; $fn$;
create function public.studio_media_record_dispatch(p_user uuid,p_job uuid,p_approval text,p_hash text,p_provider_id text)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare j public.studio_media_live_jobs%rowtype; a public.studio_media_dispatch_attempts%rowtype;
begin
 select * into j from public.studio_media_live_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or j.state<>'claimed' or p_hash is null then return false;end if;
 select * into a from public.studio_media_dispatch_attempts where job_id=p_job for update;
 if not found or a.state<>'claimed' or a.request_hash is distinct from p_hash then return false;end if;
 if p_provider_id is not null and p_provider_id !~ '^[A-Za-z0-9_-]{1,160}$' then return false;end if;
 if p_provider_id is null then
  update public.studio_media_dispatch_attempts set state='reconcile_required',receipt_at=now() where job_id=p_job;
  update public.studio_media_live_jobs set state='reconcile_required' where id=p_job;
 else
  update public.studio_media_dispatch_attempts set state='accepted',provider_request_id=p_provider_id,receipt_at=now() where job_id=p_job;
  update public.studio_media_live_jobs set provider_request_id=p_provider_id where id=p_job;
 end if;
 return true;
end; $fn$;
revoke all on function public.studio_media_claim_dispatch(uuid,uuid,text,text,text),public.studio_media_record_dispatch(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_media_claim_dispatch(uuid,uuid,text,text,text),public.studio_media_record_dispatch(uuid,uuid,text,text,text) to service_role;

-- Isolated server-only media result bucket: customer cannot read/write directly.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('studio-media-results-private','studio-media-results-private',false,50000000,array['video/mp4','audio/mpeg']);
create policy studio_media_results_server_only on storage.objects as restrictive for all to anon,authenticated
using(bucket_id <> 'studio-media-results-private') with check(bucket_id <> 'studio-media-results-private');
-- Isolated result registration, no payment or dispatch. Receipt must match a
-- previously accepted job. Worker verifies private bytes before calling.
create function public.studio_media_record_verified_artifact(p_user uuid,p_job uuid,p_approval text,p_provider_id text,p_sha text,p_bytes bigint,p_mime text,p_duration_ms integer)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare j public.studio_media_live_jobs%rowtype; a public.studio_media_dispatch_attempts%rowtype; expected_mime text; path text;
begin
 select * into j from public.studio_media_live_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or j.state<>'claimed' or j.provider_request_id is distinct from p_provider_id or p_provider_id is null then return false;end if;
 select * into a from public.studio_media_dispatch_attempts where job_id=p_job for share;
 if not found or a.state<>'accepted' or a.provider_request_id is distinct from p_provider_id then return false;end if;
 expected_mime:=case when j.operation='narration' then 'audio/mpeg' else 'video/mp4' end;
 if p_mime is distinct from expected_mime or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and (case when expected_mime='audio/mpeg' then 15000000 else 50000000 end) or p_duration_ms is null or p_duration_ms not between 250 and 30000 then return false;end if;
 if j.identity_binding is not null and not exists(select 1 from public.studio_get_character_voice_binding(p_user,j.project_id,j.identity_binding,j.approval_hash)) then return false;end if;
 if not exists(select 1 from public.studio_projects where id=j.project_id and user_id=p_user) then return false;end if;
 path:=p_user::text||'/'||j.project_id::text||'/'||p_job::text||'/'||p_sha||(case when expected_mime='audio/mpeg' then '.mp3' else '.mp4' end);
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id where o.bucket_id='studio-media-results-private' and b.public=false and o.name=path and o.metadata->>'size'=p_bytes::text and o.metadata->>'mimetype'=p_mime) then return false;end if;
 update public.studio_media_live_jobs set state='artifact_review',artifact_sha=p_sha,artifact_bytes=p_bytes,artifact_path=path where id=p_job;
 return true;
end; $fn$;
revoke all on function public.studio_media_record_verified_artifact(uuid,uuid,text,text,text,bigint,text,integer) from public,anon,authenticated;
grant execute on function public.studio_media_record_verified_artifact(uuid,uuid,text,text,text,bigint,text,integer) to service_role;
