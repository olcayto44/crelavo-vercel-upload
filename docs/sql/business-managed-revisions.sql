-- Team-managed revision requests. Monthly revision rounds are separate from creative quantity reservations.
create table public.business_service_revisions (
 id uuid primary key,
 order_id uuid not null references public.business_service_orders(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 period_id uuid not null,
 foreign key(period_id,user_id) references public.business_creative_periods(id,user_id),
 brief text not null check(length(brief) between 10 and 3000),
 state text not null default 'requested' check(state in ('requested','in_production','quality_review','rejected','delivered')),
 response text not null default '' check(length(response)<=2000),
 version integer not null default 1 check(version>0),
 delivery_path text unique,
 delivery_bytes bigint check(delivery_bytes between 1 and 52428800),
 delivered_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((state='delivered')=(delivery_path is not null and delivery_bytes is not null and delivered_at is not null))
);
create unique index business_service_revision_one_open on public.business_service_revisions(order_id) where state in ('requested','in_production','quality_review');
create index business_service_revision_period_idx on public.business_service_revisions(user_id,period_id);
alter table public.business_service_revisions enable row level security;
revoke all on public.business_service_revisions from public,anon,authenticated;
grant select,insert,update on public.business_service_revisions to service_role;
create function public.business_request_service_revision(p_user uuid,p_order uuid,p_id uuid,p_brief text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;t public.business_creative_terms%rowtype;r public.business_creative_reservations%rowtype;w public.business_creative_periods%rowtype; prior public.business_service_revisions%rowtype; lim integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into prior from public.business_service_revisions where id=p_id;
 if found then if prior.user_id<>p_user or prior.order_id<>p_order or prior.brief<>p_brief then raise exception 'service_revision_conflict';end if;return prior.id;end if;
 select * into o from public.business_service_orders where id=p_order and user_id=p_user for update;
 if not found or o.state<>'delivered' or o.delivery_path is null then raise exception 'service_revision_not_available';end if;
 select * into t from public.business_creative_terms where id=o.term_id and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() or not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_payment_review_required';end if;
 select * into r from public.business_creative_reservations where id=o.reservation_id and user_id=p_user;
 if not found or r.status<>'consumed' then raise exception 'service_reservation_required';end if;
 select * into w from public.business_creative_periods where id=r.period_id and user_id=p_user for update;
 if not found or w.starts_at>now() or w.ends_at<=now() then raise exception 'service_revision_period_ended';end if;
 lim:=case t.package_id when 'starter' then 1 else 2 end;
 if (select count(*) from public.business_service_revisions where user_id=p_user and period_id=w.id and state<>'rejected')>=lim then raise exception 'service_revision_allowance_insufficient';end if;
 insert into public.business_service_revisions(id,order_id,user_id,period_id,brief) values(p_id,p_order,p_user,w.id,p_brief);
 update public.business_service_orders set state='revision_requested',revision=revision+1,updated_at=now() where id=o.id;
 return p_id;
end $$;
create function public.business_review_service_revision(p_id uuid,p_version integer,p_action text,p_note text,p_path text,p_bytes bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.business_service_revisions%rowtype;o public.business_service_orders%rowtype;t public.business_creative_terms%rowtype; owner_id uuid; next_state text;
begin
 select user_id into owner_id from public.business_service_revisions where id=p_id;
 if not found then raise exception 'service_revision_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,0));
 select * into r from public.business_service_revisions where id=p_id for update;
 if r.state='delivered' and p_action='deliver' and r.delivery_path=p_path and r.delivery_bytes=p_bytes then return 'delivered';end if;
 if r.version<>p_version or p_note is null or length(p_note)>2000 then raise exception 'service_revision_conflict';end if;
 select * into o from public.business_service_orders where id=r.order_id and user_id=r.user_id for update;
 if not found or o.state<>'revision_requested' then raise exception 'service_revision_order_invalid';end if;
 if p_action='start' and r.state='requested' then next_state:='in_production';
 elsif p_action='review' and r.state='in_production' then next_state:='quality_review';
 elsif p_action='rework' and r.state='quality_review' then next_state:='in_production';
 elsif p_action='reject' and r.state in ('requested','in_production','quality_review') then next_state:='rejected';
 elsif p_action='deliver' and r.state='quality_review' then
  select * into t from public.business_creative_terms where id=o.term_id and user_id=o.user_id for update;
  if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() or not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_payment_review_required';end if;
  if p_path is null or p_path !~ ('^'||o.id::text||'/[0-9a-f-]{36}\.zip$') or p_bytes is null or p_bytes not between 1 and 52428800 then raise exception 'service_delivery_invalid';end if;
  if exists(select 1 from public.business_service_orders where delivery_path=p_path) or exists(select 1 from public.business_service_revisions where delivery_path=p_path) then raise exception 'service_delivery_conflict';end if;
  if not exists(select 1 from storage.buckets b where b.id='business-managed-deliveries-private' and b.public=false and b.file_size_limit=52428800 and b.allowed_mime_types=array['application/zip']::text[]) or not exists(select 1 from storage.objects s where s.bucket_id='business-managed-deliveries-private' and s.name=p_path and s.metadata->>'mimetype'='application/zip' and s.metadata->>'size'=p_bytes::text) then raise exception 'service_file_unverified';end if;
  next_state:='delivered';
 else raise exception 'service_transition_invalid';end if;
 update public.business_service_revisions set state=next_state,response=p_note,version=version+1,updated_at=now(),delivery_path=case when next_state='delivered' then p_path else null end,delivery_bytes=case when next_state='delivered' then p_bytes else null end,delivered_at=case when next_state='delivered' then now() else null end where id=r.id;
 if next_state in ('delivered','rejected') then update public.business_service_orders set state='delivered',revision=revision+1,updated_at=now() where id=o.id;end if;
 return next_state;
end $$;
create function public.business_service_revision_download(p_user uuid,p_id uuid)
returns text language sql stable security invoker set search_path='' as $$
 select r.delivery_path from public.business_service_revisions r
 join public.business_service_orders o on o.id=r.order_id and o.user_id=r.user_id
 join public.business_creative_terms t on t.id=o.term_id and t.user_id=o.user_id
 join storage.objects s on s.bucket_id='business-managed-deliveries-private' and s.name=r.delivery_path
 join storage.buckets b on b.id=s.bucket_id
 where r.id=p_id and r.user_id=p_user and r.state='delivered' and t.status='active' and t.starts_at<=now() and t.ends_at>now() and b.public=false and s.metadata->>'mimetype'='application/zip' and s.metadata->>'size'=r.delivery_bytes::text and public.business_payment_journal_clear(t.payment_id,t.membership_id);
$$;
revoke all on function public.business_request_service_revision(uuid,uuid,uuid,text),public.business_review_service_revision(uuid,integer,text,text,text,bigint),public.business_service_revision_download(uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_request_service_revision(uuid,uuid,uuid,text),public.business_review_service_revision(uuid,integer,text,text,text,bigint),public.business_service_revision_download(uuid,uuid) to service_role;
