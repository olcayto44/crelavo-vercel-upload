
create table public.business_creative_terms (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 payment_id text not null unique check (payment_id ~ '^pay_[A-Za-z0-9_-]+$'),
 membership_id text not null check (membership_id ~ '^mem_[A-Za-z0-9_-]+$'),
 plan_id text not null check (plan_id ~ '^plan_[A-Za-z0-9_-]+$'),
 package_id text not null check (package_id in ('starter','growth','premium')),
 billing text not null check (billing in ('monthly','annual')),
 status text not null default 'pending_review' check(status in ('pending_review','active','suspended','revoked')),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 images_limit integer not null check(images_limit between 0 and 100000),
 videos_limit integer not null check(videos_limit between 0 and 10000),
 seconds_limit integer not null check(seconds_limit between 0 and 3000000),
 created_at timestamptz not null default now(),
 check (ends_at = starts_at + (case billing when 'monthly' then 720 else 8760 end)*interval '1 hour'),
 unique(id,user_id)
);
create index business_creative_terms_owner_idx on public.business_creative_terms(user_id,status,ends_at);
create index business_creative_terms_membership_idx on public.business_creative_terms(membership_id);
create table public.business_creative_periods (
 id uuid primary key default gen_random_uuid(),
 term_id uuid not null,
 user_id uuid not null,
 period_index integer not null check(period_index between 0 and 11),
 starts_at timestamptz not null,
 ends_at timestamptz not null check(ends_at>starts_at),
 images_limit integer not null check(images_limit>=0),
 videos_limit integer not null check(videos_limit>=0),
 seconds_limit integer not null check(seconds_limit>=0),
 images_used integer not null default 0 check(images_used>=0),
 videos_used integer not null default 0 check(videos_used>=0),
 seconds_used integer not null default 0 check(seconds_used>=0),
 images_reserved integer not null default 0 check(images_reserved>=0),
 videos_reserved integer not null default 0 check(videos_reserved>=0),
 seconds_reserved integer not null default 0 check(seconds_reserved>=0),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id) on delete restrict,
 unique(term_id,period_index),
 unique(id,user_id),
 check(images_used::bigint+images_reserved<=images_limit),
 check(videos_used::bigint+videos_reserved<=videos_limit),
 check(seconds_used::bigint+seconds_reserved<=seconds_limit)
);
create table public.business_creative_reservations (
 id uuid primary key default gen_random_uuid(),
 period_id uuid not null,
 user_id uuid not null,
 request_key text not null check(length(request_key) between 1 and 160),
 images integer not null check(images>=0),
 videos integer not null check(videos>=0),
 seconds integer not null check(seconds>=0),
 status text not null default 'reserved' check(status in ('reserved','consumed','released')),
 created_at timestamptz not null default now(),
 settled_at timestamptz,
 foreign key(period_id,user_id) references public.business_creative_periods(id,user_id) on delete restrict,
 unique(user_id,request_key),
 check(images>0 or videos>0),
 check((videos=0)=(seconds=0)),
 check((status='reserved')=(settled_at is null))
);
alter table public.business_creative_terms enable row level security;
alter table public.business_creative_periods enable row level security;
alter table public.business_creative_reservations enable row level security;
revoke all on public.business_creative_terms,public.business_creative_periods,public.business_creative_reservations from public,anon,authenticated;
grant select,insert,update on public.business_creative_terms,public.business_creative_periods,public.business_creative_reservations to service_role;
create function public.business_reserve_creative(p_user uuid,p_term uuid,p_key text,p_images integer,p_videos integer,p_seconds integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 t public.business_creative_terms%rowtype;
 w public.business_creative_periods%rowtype;
 r public.business_creative_reservations%rowtype;
 idx integer; ts timestamptz; te timestamptz; new_id uuid;
begin
 if p_key is null or length(p_key) not between 1 and 160 or p_images is null or p_videos is null or p_seconds is null
 or least(p_images,p_videos,p_seconds)<0 or (p_images=0 and p_videos=0) or ((p_videos=0)<>(p_seconds=0)) then raise exception 'invalid_creative_request'; end if;
 -- serialize all reservations for a user, then lock the specific paid term
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into r from public.business_creative_reservations where user_id=p_user and request_key=p_key;
 if found then
  if r.images<>p_images or r.videos<>p_videos or r.seconds<>p_seconds or not exists(select 1 from public.business_creative_periods where id=r.period_id and term_id=p_term) then raise exception 'creative_request_conflict'; end if;
  if r.status<>'reserved' then raise exception 'creative_request_already_settled'; end if;
  if not exists(select 1 from public.business_creative_terms where id=p_term and user_id=p_user and status='active' and starts_at<=now() and ends_at>now()) then raise exception 'creative_term_inactive'; end if;
  if not exists(select 1 from public.business_creative_periods where id=r.period_id and ends_at>now()) then raise exception 'creative_reservation_expired'; end if;
  return r.id;
 end if;
 select * into t from public.business_creative_terms where id=p_term and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() then raise exception 'creative_term_inactive'; end if;
 idx:=case t.billing when 'annual' then least(11,floor(extract(epoch from (now()-t.starts_at))/2592000)::integer) else 0 end;
 ts:=t.starts_at+idx*interval '720 hours'; te:=case when idx=11 or t.billing='monthly' then t.ends_at else least(t.ends_at,ts+interval '720 hours') end;
 insert into public.business_creative_periods(term_id,user_id,period_index,starts_at,ends_at,images_limit,videos_limit,seconds_limit)
 values(t.id,t.user_id,idx,ts,te,t.images_limit,t.videos_limit,t.seconds_limit) on conflict(term_id,period_index) do nothing;
 select * into w from public.business_creative_periods where term_id=t.id and period_index=idx for update;
 if p_images>w.images_limit-w.images_used-w.images_reserved or p_videos>w.videos_limit-w.videos_used-w.videos_reserved or p_seconds>w.seconds_limit-w.seconds_used-w.seconds_reserved then raise exception 'creative_allowance_insufficient'; end if;
 update public.business_creative_periods set images_reserved=images_reserved+p_images,videos_reserved=videos_reserved+p_videos,seconds_reserved=seconds_reserved+p_seconds where id=w.id;
 insert into public.business_creative_reservations(period_id,user_id,request_key,images,videos,seconds) values(w.id,p_user,p_key,p_images,p_videos,p_seconds) returning id into new_id;
 return new_id;
end $$;
create function public.business_settle_creative(p_user uuid,p_reservation uuid,p_consume boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.business_creative_reservations%rowtype; target text;
begin
 if p_consume is null then raise exception 'invalid_creative_settlement'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into r from public.business_creative_reservations where id=p_reservation and user_id=p_user for update;
 if not found then raise exception 'creative_reservation_not_found'; end if;
 target:=case when p_consume then 'consumed' else 'released' end;
 if r.status=target then return target; end if;
 if r.status<>'reserved' then raise exception 'creative_settlement_conflict'; end if;
 update public.business_creative_periods set images_reserved=images_reserved-r.images,videos_reserved=videos_reserved-r.videos,seconds_reserved=seconds_reserved-r.seconds,
 images_used=images_used+case when p_consume then r.images else 0 end,
 videos_used=videos_used+case when p_consume then r.videos else 0 end,
 seconds_used=seconds_used+case when p_consume then r.seconds else 0 end where id=r.period_id and user_id=p_user;
 update public.business_creative_reservations set status=target,settled_at=now() where id=r.id;
 return target;
end $$;
revoke all on function public.business_reserve_creative(uuid,uuid,text,integer,integer,integer) from public,anon,authenticated;
revoke all on function public.business_settle_creative(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.business_reserve_creative(uuid,uuid,text,integer,integer,integer) to service_role;
grant execute on function public.business_settle_creative(uuid,uuid,boolean) to service_role;
