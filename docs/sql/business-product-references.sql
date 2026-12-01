
-- Brand product catalog references to existing, verified Studio library media.
create table public.business_brand_products (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 workspace_id uuid not null,
 sku text not null check(length(btrim(sku)) between 1 and 120),
 name text not null check(length(btrim(name)) between 1 and 160),
 item_id uuid not null, version integer not null,
 media_id uuid not null references public.model_media_assets(id),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 archived_at timestamptz,
 foreign key(workspace_id,user_id) references public.business_brand_workspaces(id,user_id),
 foreign key(item_id,user_id,version) references public.studio_library_versions(item_id,user_id,version)
);
create unique index business_brand_product_sku_active on public.business_brand_products(workspace_id,lower(sku)) where archived_at is null;
alter table public.business_brand_products enable row level security;
revoke all on public.business_brand_products from public,anon,authenticated;
grant select,insert,update on public.business_brand_products to service_role;
create function public.business_link_product(p_user uuid,p_workspace uuid,p_sku text,p_name text,p_item uuid,p_version integer,p_media uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare m public.model_media_assets%rowtype; existing public.business_brand_products%rowtype; result uuid;
begin
 if p_user is null or p_workspace is null or p_item is null or p_version is null or p_media is null or p_sku is null or length(btrim(p_sku)) not between 1 and 120 or p_name is null or length(btrim(p_name)) not between 1 and 160 then raise exception 'invalid_product_reference';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 if (select count(*) from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'creative_term_inactive';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=p_workspace and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 if not exists(select 1 from public.studio_library_items i join public.studio_library_media_links l on l.item_id=i.id and l.user_id=i.user_id and l.version=i.latest_version where i.id=p_item and i.user_id=p_user and i.kind='object' and i.archived_at is null and i.latest_version=p_version and l.media_id=p_media) then raise exception 'product_reference_unverified';end if;
 select * into m from public.model_media_assets where id=p_media and user_id=p_user and kind='image' and state='verified' and sha256 is not null for share;
 if not found then raise exception 'product_reference_unverified';end if;
 if not exists(select 1 from public.studio_library_permissions where media_id=p_media and user_id=p_user and identity_kind='original_or_licensed' and status='verified' and not face_allowed and not voice_allowed) then raise exception 'product_permission_unverified';end if;
 select * into existing from public.business_brand_products where workspace_id=p_workspace and lower(sku)=lower(btrim(p_sku)) and archived_at is null;
 if found then
 if existing.user_id<>p_user or existing.name<>btrim(p_name) or existing.item_id<>p_item or existing.version<>p_version or existing.media_id<>p_media or existing.sha256<>m.sha256 then raise exception 'product_sku_conflict';end if;
 return existing.id;
 end if;
 if (select count(*) from public.business_brand_products where user_id=p_user and archived_at is null)>=100 then raise exception 'product_reference_limit';end if;
 insert into public.business_brand_products(user_id,workspace_id,sku,name,item_id,version,media_id,sha256) values(p_user,p_workspace,btrim(p_sku),btrim(p_name),p_item,p_version,p_media,m.sha256) returning id into result;
 return result;
end $$;
-- No byte delivery or provider authorization. Revalidate on every use.
create function public.business_resolve_product(p_user uuid,p_workspace uuid,p_product uuid)
returns table(media_id uuid,sha256 text,version integer) language plpgsql security invoker set search_path='' as $$
begin
 return query select p.media_id,p.sha256,p.version from public.business_brand_products p
 join public.business_brand_workspaces w on w.id=p.workspace_id and w.user_id=p.user_id and w.archived_at is null
 join public.studio_library_items i on i.id=p.item_id and i.user_id=p.user_id and i.latest_version=p.version and i.kind='object' and i.archived_at is null
 join public.studio_library_media_links l on l.item_id=p.item_id and l.user_id=p.user_id and l.version=p.version and l.media_id=p.media_id
 join public.model_media_assets m on m.id=p.media_id and m.user_id=p.user_id and m.state='verified' and m.kind='image' and m.sha256=p.sha256
 join public.studio_library_permissions r on r.media_id=m.id and r.user_id=p.user_id and r.identity_kind='original_or_licensed' and r.status='verified' and not r.face_allowed and not r.voice_allowed
 where p.id=p_product and p.user_id=p_user and p.workspace_id=p_workspace and p.archived_at is null
 and (select count(*) from public.business_creative_terms t where t.user_id=p_user and t.status='active' and t.starts_at<=now() and t.ends_at>now())=1;
 if not found then raise exception 'product_reference_unverified';end if;
end $$;
revoke all on function public.business_link_product(uuid,uuid,text,text,uuid,integer,uuid),public.business_resolve_product(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_link_product(uuid,uuid,text,text,uuid,integer,uuid),public.business_resolve_product(uuid,uuid,uuid) to service_role;
