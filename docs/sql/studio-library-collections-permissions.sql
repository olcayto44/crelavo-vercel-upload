-- Isolated Crelavo Assets expansion. Media remains private and provider dispatch is disabled.
create table public.studio_library_permissions (
 media_id uuid primary key references public.model_media_assets(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 identity_kind text not null check(identity_kind in ('self','authorized_person','original_or_licensed')),
 status text not null default 'pending' check(status in ('pending','verified','rejected','revoked')),
 declared_at timestamptz not null default now(),
 face_allowed boolean not null default false,voice_allowed boolean not null default false,
 reviewed_at timestamptz,reviewer text,review_note text check(length(review_note)<=1000),
 check(status<>'verified' or (reviewed_at is not null and reviewer is not null and length(btrim(review_note))>=10))
);
create index studio_library_permissions_owner on public.studio_library_permissions(user_id,status);
create table public.studio_library_collections (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(length(btrim(name)) between 1 and 120), description text not null default '' check(length(description)<=1500),
 project_id uuid references public.studio_agent_projects(id) on delete restrict,
 test_job_id uuid references public.studio_stage_jobs(id) on delete restrict,
 created_at timestamptz not null default now(),unique(id,user_id),
 check(project_id is null or test_job_id is null)
);
create index studio_library_collections_owner on public.studio_library_collections(user_id,created_at desc);
create table public.studio_library_collection_items (
 collection_id uuid not null,user_id uuid not null,item_id uuid not null,version integer not null,
 ordinal integer not null check(ordinal between 0 and 19),
 primary key(collection_id,item_id),unique(collection_id,ordinal),
 foreign key(collection_id,user_id) references public.studio_library_collections(id,user_id) on delete cascade,
 foreign key(item_id,user_id,version) references public.studio_library_versions(item_id,user_id,version) on delete restrict
);
alter table public.studio_library_permissions enable row level security;
alter table public.studio_library_collections enable row level security;
alter table public.studio_library_collection_items enable row level security;
revoke all on public.studio_library_permissions,public.studio_library_collections,public.studio_library_collection_items from public,anon,authenticated;
grant select,insert,update on public.studio_library_permissions to service_role;
grant select,insert,delete on public.studio_library_collections,public.studio_library_collection_items to service_role;
create function public.studio_library_collection_create(p_user uuid,p_name text,p_description text,p_project uuid,p_test_job uuid,p_items jsonb)
returns uuid language plpgsql security invoker set search_path to '' as $$
declare cid uuid; v jsonb; n integer:=0;
begin
 if p_user is null or p_name is null or length(btrim(p_name)) not between 1 and 120 or p_description is null or length(p_description)>1500 or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 20 or (p_project is not null and p_test_job is not null) then raise exception 'invalid_collection';end if;
 if p_project is not null and not exists(select 1 from public.studio_agent_projects where id=p_project and user_id=p_user) then raise exception 'project_owner_required';end if;
 if p_test_job is not null and not exists(select 1 from public.studio_stage_jobs where id=p_test_job and user_id=p_user) then raise exception 'project_owner_required';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,1));
 if (select count(*) from public.studio_library_collections where user_id=p_user)>=200 then raise exception 'collection_limit';end if;
 insert into public.studio_library_collections(user_id,name,description,project_id,test_job_id) values(p_user,btrim(p_name),p_description,p_project,p_test_job) returning id into cid;
 for v in select value from jsonb_array_elements(p_items) loop
 if not exists(select 1 from public.studio_library_versions x join public.studio_library_items i on i.id=x.item_id and i.user_id=x.user_id where x.item_id=(v->>'id')::uuid and x.user_id=p_user and x.version=(v->>'version')::int and i.archived_at is null) then raise exception 'collection_item_unavailable';end if;
 insert into public.studio_library_collection_items(collection_id,user_id,item_id,version,ordinal) values(cid,p_user,(v->>'id')::uuid,(v->>'version')::int,n);
 n:=n+1;
 end loop;
 return cid;
end $$;
revoke all on function public.studio_library_collection_create(uuid,text,text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.studio_library_collection_create(uuid,text,text,uuid,uuid,jsonb) to service_role;
