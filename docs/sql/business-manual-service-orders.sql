-- Human-managed creative service, isolated from automatic provider dispatch.
create table public.business_service_orders (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete restrict,
 brand_name text not null check(length(brand_name) between 1 and 120),
 title text not null check(length(title) between 1 and 160),
 brief text not null check(length(brief) between 10 and 6000),
 reference_url text not null default '' check(length(reference_url)<=500),
 images integer not null check(images between 0 and 40),
 videos integer not null check(videos between 0 and 20),
 seconds integer not null check(seconds between 0 and 600),
 check(images+videos>0 and ((videos=0)=(seconds=0))),
 state text not null default 'submitted' check(state in ('submitted','accepted','in_production','quality_review','cancelled','delivered','revision_requested')),
 reservation_id uuid unique references public.business_creative_reservations(id) on delete restrict,
 term_id uuid,
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id),
 due_at date,
 customer_note text not null default '' check(length(customer_note)<=2000),
 revision integer not null default 1 check(revision>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((reservation_id is null)=(term_id is null))
);
create index business_service_orders_owner_idx on public.business_service_orders(user_id,created_at desc);
create index business_service_orders_state_idx on public.business_service_orders(state,created_at);
alter table public.business_service_orders enable row level security;
revoke all on public.business_service_orders from public,anon,authenticated;
grant select,insert,update on public.business_service_orders to service_role;

create function public.business_submit_service_order(p_user uuid,p_id uuid,p_brand text,p_title text,p_brief text,p_reference text,p_images integer,p_videos integer,p_seconds integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into o from public.business_service_orders where id=p_id;
 if found then
  if o.user_id<>p_user or o.brand_name<>p_brand or o.title<>p_title or o.brief<>p_brief or o.reference_url<>p_reference or o.images<>p_images or o.videos<>p_videos or o.seconds<>p_seconds then raise exception 'service_request_conflict';end if;
  return o.id;
 end if;
 if (select count(*) from public.business_service_orders where user_id=p_user and state='submitted')>=10 then raise exception 'service_request_limit';end if;
 insert into public.business_service_orders(id,user_id,brand_name,title,brief,reference_url,images,videos,seconds) values(p_id,p_user,p_brand,p_title,p_brief,p_reference,p_images,p_videos,p_seconds);
 return p_id;
end $$;
create function public.business_review_service_order(p_id uuid,p_revision integer,p_action text,p_due date,p_note text)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;t public.business_creative_terms%rowtype; r uuid; next_state text; owner_id uuid;
begin
 select user_id into owner_id from public.business_service_orders where id=p_id;
 if not found then raise exception 'service_order_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,0));
 select * into o from public.business_service_orders where id=p_id for update;
 if o.revision<>p_revision then raise exception 'service_revision_conflict';end if;
 if p_note is null or length(p_note)>2000 then raise exception 'service_note_invalid';end if;
 if p_action='accept' and o.state='submitted' then
  if p_due is null or p_due<current_date then raise exception 'service_due_invalid';end if;
  if (select count(*) from public.business_creative_terms where user_id=o.user_id and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'service_paid_term_required';end if;
  select * into t from public.business_creative_terms where user_id=o.user_id and status='active' and starts_at<=now() and ends_at>now() for update;
  if not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_payment_review_required';end if;
  if o.videos>0 and (o.seconds<o.videos*(case t.package_id when 'starter' then 5 when 'growth' then 10 else 15 end) or o.seconds>o.videos*(case t.package_id when 'starter' then 10 when 'growth' then 15 else 30 end)) then raise exception 'service_video_duration_invalid';end if;
  r:=public.business_reserve_creative(o.user_id,t.id,'manual-service:'||o.id::text,o.images,o.videos,o.seconds);
  update public.business_service_orders set term_id=t.id,reservation_id=r,due_at=p_due where id=o.id;
  next_state:='accepted';
 elsif p_action='start' and o.state='accepted' then next_state:='in_production';
 elsif p_action='review' and o.state='in_production' then next_state:='quality_review';
 elsif p_action='rework' and o.state='quality_review' then next_state:='in_production';
 elsif p_action='cancel' and o.state in ('submitted','accepted','in_production','quality_review') then
  if o.reservation_id is not null then perform public.business_settle_creative(o.user_id,o.reservation_id,false);end if;
  next_state:='cancelled';
 else raise exception 'service_transition_invalid';
 end if;
 update public.business_service_orders set state=next_state,customer_note=p_note,revision=revision+1,updated_at=now() where id=o.id;
 return next_state;
end $$;
revoke all on function public.business_submit_service_order(uuid,uuid,text,text,text,text,integer,integer,integer),public.business_review_service_order(uuid,integer,text,date,text) from public,anon,authenticated;
grant execute on function public.business_submit_service_order(uuid,uuid,text,text,text,text,integer,integer,integer),public.business_review_service_order(uuid,integer,text,date,text) to service_role;
