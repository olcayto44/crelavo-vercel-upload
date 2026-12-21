-- Private customer reference uploads; keep source assets separate from final deliveries.
create table public.business_service_references (
 id uuid primary key,
 order_id uuid not null references public.business_service_orders(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 path text not null unique,
 display_name text not null check(length(display_name) between 1 and 160),
 mime text not null check(mime in ('image/jpeg','image/png','image/webp','application/pdf')),
 bytes bigint not null check(bytes between 1 and 10485760),
 state text not null default 'pending' check(state in ('pending','ready')),
 created_at timestamptz not null default now(),
 ready_at timestamptz,
 check((state='ready')=(ready_at is not null))
);
create index business_service_references_order_idx on public.business_service_references(order_id,user_id);
alter table public.business_service_references enable row level security;
revoke all on public.business_service_references from public,anon,authenticated;
grant select,insert,update on public.business_service_references to service_role;
create policy business_managed_references_no_direct_client on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'business-managed-references-private') with check(bucket_id<>'business-managed-references-private');

create function public.business_claim_service_reference(p_user uuid,p_order uuid,p_id uuid,p_name text,p_mime text,p_bytes bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;r public.business_service_references%rowtype;p text;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into o from public.business_service_orders where id=p_order and user_id=p_user for update;
 if not found or o.state not in ('submitted','accepted','in_production','revision_requested') then raise exception 'service_reference_order_unavailable';end if;
 select * into r from public.business_service_references where id=p_id;
 if found then
  if r.user_id<>p_user or r.order_id<>p_order or r.display_name<>p_name or r.mime<>p_mime or r.bytes<>p_bytes or r.state<>'pending' or r.created_at<now()-interval '2 hours' then raise exception 'service_reference_conflict';end if;
  return r.path;
 end if;
 if (select count(*) from public.business_service_references where order_id=p_order and (state='ready' or created_at>=now()-interval '2 hours'))>=20 then raise exception 'service_reference_limit';end if;
 p:=p_order::text||'/'||p_id::text||case p_mime when 'image/jpeg' then '.jpg' when 'image/png' then '.png' when 'image/webp' then '.webp' when 'application/pdf' then '.pdf' else '.invalid' end;
 insert into public.business_service_references(id,order_id,user_id,path,display_name,mime,bytes) values(p_id,p_order,p_user,p,p_name,p_mime,p_bytes);
 return p;
end $$;
create function public.business_confirm_service_reference(p_user uuid,p_id uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.business_service_references%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into r from public.business_service_references where id=p_id and user_id=p_user for update;
 if not found then raise exception 'service_reference_not_found';end if;
 if r.state='ready' then return 'ready';end if;
 if not exists(select 1 from public.business_service_orders o where o.id=r.order_id and o.user_id=p_user and o.state in ('submitted','accepted','in_production','revision_requested')) then raise exception 'service_reference_order_unavailable';end if;
 if not exists(select 1 from storage.buckets b where b.id='business-managed-references-private' and b.public=false and b.file_size_limit=10485760) or not exists(select 1 from storage.objects s where s.bucket_id='business-managed-references-private' and s.name=r.path and s.metadata->>'mimetype'=r.mime and s.metadata->>'size'=r.bytes::text) then raise exception 'service_reference_unverified';end if;
 update public.business_service_references set state='ready',ready_at=now() where id=r.id;
 return 'ready';
end $$;
revoke all on function public.business_claim_service_reference(uuid,uuid,uuid,text,text,bigint),public.business_confirm_service_reference(uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_claim_service_reference(uuid,uuid,uuid,text,text,bigint),public.business_confirm_service_reference(uuid,uuid) to service_role;
