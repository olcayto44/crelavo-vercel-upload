
create table public.business_brand_workspaces (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(length(btrim(name)) between 1 and 120),
 brand_brief text not null default '' check(length(brand_brief)<=4000),
 archived_at timestamptz,
 created_at timestamptz not null default now(),
 unique(id,user_id)
);
create table public.business_brand_characters (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 workspace_id uuid not null,
 item_id uuid not null,
 version integer not null,
 created_at timestamptz not null default now(),
 archived_at timestamptz,
 foreign key(workspace_id,user_id) references public.business_brand_workspaces(id,user_id),
 foreign key(item_id,user_id,version) references public.studio_library_versions(item_id,user_id,version)
);
create unique index business_brand_character_active_unique on public.business_brand_characters(user_id,item_id) where archived_at is null;
alter table public.business_brand_workspaces enable row level security;
alter table public.business_brand_characters enable row level security;
revoke all on public.business_brand_workspaces,public.business_brand_characters from public,anon,authenticated;
grant select,insert,update on public.business_brand_workspaces,public.business_brand_characters to service_role;

create function public.business_create_brand(p_user uuid,p_name text,p_brief text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare t public.business_creative_terms%rowtype; lim integer; result uuid;
begin
 if p_user is null or p_name is null or length(btrim(p_name)) not between 1 and 120 or p_brief is null or length(p_brief)>4000 then raise exception 'invalid_brand';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into t from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now() for update;
 if not found then raise exception 'creative_term_inactive';end if;
 if (select count(*) from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'creative_term_conflict';end if;
 lim:=case t.package_id when 'starter' then 1 when 'growth' then 3 when 'premium' then 5 else 0 end;
 if (select count(*) from public.business_brand_workspaces where user_id=p_user and archived_at is null)>=lim then raise exception 'brand_limit';end if;
 insert into public.business_brand_workspaces(user_id,name,brand_brief) values(p_user,btrim(p_name),p_brief) returning id into result;
 return result;
end $$;
create function public.business_link_character(p_user uuid,p_workspace uuid,p_item uuid,p_version integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare t public.business_creative_terms%rowtype; item public.studio_library_items%rowtype; existing public.business_brand_characters%rowtype; lim integer; result uuid;
begin
 if p_user is null or p_workspace is null or p_item is null or p_version is null or p_version<1 then raise exception 'invalid_character';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into t from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now() for update;
 if not found then raise exception 'creative_term_inactive';end if;
 if (select count(*) from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'creative_term_conflict';end if;
 lim:=case t.package_id when 'growth' then 1 when 'premium' then 3 else 0 end;
 if lim=0 then raise exception 'character_limit';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=p_workspace and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 select * into item from public.studio_library_items where id=p_item and user_id=p_user and kind='character' and archived_at is null for update;
 if not found or item.latest_version<>p_version then raise exception 'character_version_unavailable';end if;
 if not exists(select 1 from public.studio_library_versions where item_id=p_item and user_id=p_user and version=p_version) then raise exception 'character_version_unavailable';end if;
 -- Store a version-pinned reference only, never authorize provider use or consent.
 select * into existing from public.business_brand_characters where user_id=p_user and item_id=p_item and archived_at is null;
 if found then
 if existing.workspace_id<>p_workspace or existing.version<>p_version then raise exception 'character_binding_conflict';end if;
 return existing.id;
 end if;
 if (select count(*) from public.business_brand_characters where user_id=p_user and archived_at is null)>=lim then raise exception 'character_limit';end if;
 insert into public.business_brand_characters(user_id,workspace_id,item_id,version) values(p_user,p_workspace,p_item,p_version) returning id into result;
 return result;
end $$;
revoke all on function public.business_create_brand(uuid,text,text),public.business_link_character(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.business_create_brand(uuid,text,text),public.business_link_character(uuid,uuid,uuid,integer) to service_role;
