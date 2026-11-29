-- Immutable storyboard draft, not a billable production job.
create table public.studio_storyboards(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 collection_id uuid not null,
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 title text not null check(length(btrim(title)) between 1 and 120),
 draft jsonb not null check(jsonb_typeof(draft)='object' and octet_length(draft::text)<=64000),
 profile_versions jsonb not null check(jsonb_typeof(profile_versions)='array'),
 total_seconds integer not null check(total_seconds between 8 and 600),
 estimated_micro_usd bigint not null check(estimated_micro_usd=total_seconds*80000),
 budget_micro_usd bigint not null check(budget_micro_usd between estimated_micro_usd and 48000000),
 created_at timestamptz not null default now(),
 unique(user_id,plan_hash),unique(id,user_id),
 foreign key(collection_id,user_id) references public.studio_library_collections(id,user_id) on delete restrict
);
create index studio_storyboards_owner_created on public.studio_storyboards(user_id,created_at desc);
create index studio_storyboards_collection_owner on public.studio_storyboards(collection_id,user_id);
create table public.studio_storyboard_scenes(
 storyboard_id uuid not null,user_id uuid not null,ordinal integer not null check(ordinal between 0 and 19),
 scene_id uuid not null,title text not null check(length(btrim(title)) between 1 and 120),
 duration_seconds integer not null check(duration_seconds between 4 and 30),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 depends_on uuid, state text not null check(state in ('planned','waiting_previous_frame')),
 primary key(storyboard_id,ordinal),unique(storyboard_id,scene_id),
 foreign key(storyboard_id,user_id) references public.studio_storyboards(id,user_id) on delete cascade,
 foreign key(storyboard_id,depends_on) references public.studio_storyboard_scenes(storyboard_id,scene_id),
 check((depends_on is null and state='planned') or (depends_on is not null and ordinal>0 and state='waiting_previous_frame'))
);
alter table public.studio_storyboards enable row level security;
alter table public.studio_storyboard_scenes enable row level security;
revoke all on public.studio_storyboards,public.studio_storyboard_scenes from public,anon,authenticated;
grant select,insert,delete on public.studio_storyboards to service_role;
grant select,insert on public.studio_storyboard_scenes to service_role;
create function public.studio_storyboard_save(p_user uuid,p_collection uuid,p_hash text,p_draft jsonb,p_profiles jsonb,p_scenes jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare sid uuid; x jsonb; d jsonb; idx int:=0; total int:=0; prev uuid; dep uuid; sc uuid; dur int; pinned jsonb;
begin
 if p_user is null or p_collection is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or jsonb_typeof(p_draft) is distinct from 'object' or jsonb_typeof(p_profiles) is distinct from 'array' or jsonb_typeof(p_scenes) is distinct from 'array' or jsonb_typeof(p_draft->'scenes') is distinct from 'array' then raise exception 'storyboard_invalid';end if;
 if jsonb_array_length(p_scenes) not between 2 and 20 or jsonb_array_length(p_scenes)<>jsonb_array_length(p_draft->'scenes') then raise exception 'storyboard_invalid';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,3));
 perform 1 from public.studio_library_collections where id=p_collection and user_id=p_user for key share;
 if not found then raise exception 'storyboard_collection_owner';end if;
 select jsonb_agg(jsonb_build_object('id',item_id,'version',version) order by ordinal) into pinned from public.studio_library_collection_items where collection_id=p_collection and user_id=p_user;
 if pinned is null or pinned is distinct from p_profiles then raise exception 'storyboard_profiles_changed';end if;
 if exists(select 1 from public.studio_library_collection_items ci join public.studio_library_items i on i.id=ci.item_id and i.user_id=ci.user_id where ci.collection_id=p_collection and ci.user_id=p_user and i.archived_at is not null) then raise exception 'storyboard_profiles_changed';end if;
 if exists(select 1 from public.studio_library_collection_items ci join public.studio_library_media_links ml on ml.item_id=ci.item_id and ml.version=ci.version and ml.user_id=ci.user_id left join public.studio_library_permissions p on p.media_id=ml.media_id and p.user_id=ci.user_id left join public.model_media_assets m on m.id=ml.media_id and m.user_id=ci.user_id where ci.collection_id=p_collection and ci.user_id=p_user and (p.status is distinct from 'verified' or m.state is distinct from 'verified')) then raise exception 'storyboard_permission_required';end if;
 select id into sid from public.studio_storyboards where user_id=p_user and plan_hash=p_hash;
 if found then return sid;end if;
 if (select count(*) from public.studio_storyboards where user_id=p_user)>=100 then raise exception 'storyboard_limit';end if;
 for x in select value from jsonb_array_elements(p_scenes) loop
 d:=p_draft->'scenes'->idx;sc:=(x->>'id')::uuid;dur:=(x->>'duration')::int;dep:=(x->>'dependsOn')::uuid;
 if sc is null or dur is null or dur not between 4 and 30 or (x->>'ordinal')::int is distinct from idx or x->>'id' is distinct from d->>'id' or x->>'title' is distinct from d->>'title' or x->>'duration' is distinct from d->>'duration' or (dep is not null and dep is distinct from prev) or ((dep is not null) is distinct from coalesce((d->>'continuePrevious')::boolean,false)) then raise exception 'storyboard_order';end if;
 total:=total+dur;idx:=idx+1;prev:=sc;
 end loop;
 if (p_draft->>'budgetMicroUSD')::bigint is null or total*80000>(p_draft->>'budgetMicroUSD')::bigint then raise exception 'storyboard_budget';end if;
 insert into public.studio_storyboards(user_id,collection_id,plan_hash,title,draft,profile_versions,total_seconds,estimated_micro_usd,budget_micro_usd) values(p_user,p_collection,p_hash,p_draft->>'title',p_draft,p_profiles,total,total*80000,(p_draft->>'budgetMicroUSD')::bigint) returning id into sid;
 for x in select value from jsonb_array_elements(p_scenes) loop
 insert into public.studio_storyboard_scenes(storyboard_id,user_id,ordinal,scene_id,title,duration_seconds,plan_hash,depends_on,state) values(sid,p_user,(x->>'ordinal')::int,(x->>'id')::uuid,x->>'title',(x->>'duration')::int,x->>'hash',(x->>'dependsOn')::uuid,case when x->>'dependsOn' is null then 'planned' else 'waiting_previous_frame' end);
 end loop;
 return sid;
end $$;
revoke all on function public.studio_storyboard_save(uuid,uuid,text,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.studio_storyboard_save(uuid,uuid,text,jsonb,jsonb,jsonb) to service_role;