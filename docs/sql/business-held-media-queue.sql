
-- Test-only queue admission, atomic with existing quota and cost reservations.
-- No worker polls these entries and no provider call is authorized.
create table public.business_media_queue (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id),
 request_id uuid not null,
 term_id uuid not null,
 period_index integer not null check(period_index between 0 and 11),
 kind text not null check(kind in ('video','image')),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 brief jsonb not null check(jsonb_typeof(brief)='object' and octet_length(brief::text)<=8000),
 video_job_id uuid unique references public.business_creative_video_jobs(id),
 image_job_id uuid unique references public.business_creative_image_jobs(id),
 state text not null default 'held_for_review' check(state in ('held_for_review','cancelled')),
 approved_at timestamptz not null default now(),
 cancelled_at timestamptz,
 unique(user_id,request_id),
 foreign key(term_id,user_id) references public.business_creative_terms(id,user_id),
 check((kind='video' and video_job_id is not null and image_job_id is null) or (kind='image' and image_job_id is not null and video_job_id is null)),
 check((state='cancelled')=(cancelled_at is not null))
);
alter table public.business_media_queue enable row level security;
revoke all on public.business_media_queue from public,anon,authenticated;
grant select,insert,update on public.business_media_queue to service_role;
create function public.business_enqueue_media(p_user uuid,p_request uuid,p_term uuid,p_period integer,p_kind text,p_hash text,p_brief jsonb,p_tariff text,p_max integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare t public.business_creative_terms%rowtype; q public.business_media_queue%rowtype; idx integer; job uuid; result uuid;
begin
 if p_user is null or p_request is null or p_term is null or p_period is null or p_kind is null or p_kind not in ('video','image') or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_brief is null or jsonb_typeof(p_brief)<>'object' or octet_length(p_brief::text)>8000 then raise exception 'invalid_queue_request';end if;
 if p_kind='video' then
 if not (p_brief ?& array['prompt','duration','aspect']) or (p_brief-array['prompt','duration','aspect'])<>'{}'::jsonb or jsonb_typeof(p_brief->'prompt')<>'string' or length(btrim(p_brief->>'prompt')) not between 10 and 1500 or jsonb_typeof(p_brief->'duration')<>'number' or (p_brief->>'duration') !~ '^[0-9]{1,2}$' or (p_brief->>'duration')::integer not between 5 and 30 or coalesce(p_brief->>'aspect','') not in ('16:9','9:16','1:1') or p_tariff is not null or p_max is not null then raise exception 'invalid_queue_brief';end if;
 else
 if not (p_brief ?& array['brandId','purpose','request']) or (p_brief-array['brandId','purpose','request'])<>'{}'::jsonb or jsonb_typeof(p_brief->'request')<>'object' or not ((p_brief->'request') ?& array['prompt','aspect']) or ((p_brief->'request')-array['prompt','aspect'])<>'{}'::jsonb or jsonb_typeof(p_brief->'request'->'prompt')<>'string' or length(btrim(p_brief->'request'->>'prompt')) not between 10 and 1500 or coalesce(p_brief->'request'->>'aspect','') not in ('1:1','16:9','4:3','3:2','2:3','3:4','9:16','21:9') or coalesce(p_brief->>'purpose','') not in ('product_packshot','lifestyle','social_ad','marketplace_listing') or p_tariff is null or p_max is null or p_brief->>'brandId' is null then raise exception 'invalid_queue_brief';end if;
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into q from public.business_media_queue where user_id=p_user and request_id=p_request;
 if found then
 if q.term_id<>p_term or q.period_index<>p_period or q.kind<>p_kind or q.plan_hash<>p_hash or q.brief<>p_brief then raise exception 'queue_request_conflict';end if;return q.id;
 end if;
 select * into t from public.business_creative_terms where id=p_term and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() then raise exception 'creative_term_inactive';end if;
 idx:=case t.billing when 'annual' then least(11,floor(extract(epoch from(now()-t.starts_at))/2592000)::integer) else 0 end;
 if idx<>p_period then raise exception 'queue_period_changed';end if;
 if p_kind='video' then
 job:=public.business_reserve_video_job(p_user,p_term,p_request::text,p_hash,(p_brief->>'duration')::integer,p_brief->>'aspect');
 insert into public.business_media_queue(user_id,request_id,term_id,period_index,kind,plan_hash,brief,video_job_id) values(p_user,p_request,p_term,p_period,p_kind,p_hash,p_brief,job) returning id into result;
 else
 job:=public.business_reserve_image_job(p_user,p_term,(p_brief->>'brandId')::uuid,p_request::text,p_hash,p_tariff,p_max);
 insert into public.business_media_queue(user_id,request_id,term_id,period_index,kind,plan_hash,brief,image_job_id) values(p_user,p_request,p_term,p_period,p_kind,p_hash,p_brief,job) returning id into result;
 end if;
 return result;
end $$;
create function public.business_cancel_held_media(p_user uuid,p_queue uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare q public.business_media_queue%rowtype;
begin
 if p_user is null or p_queue is null then raise exception 'invalid_queue_request';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into q from public.business_media_queue where id=p_queue and user_id=p_user for update;
 if not found then raise exception 'queue_not_found';end if;
 if q.state='cancelled' then return 'cancelled';end if;
 if q.kind='video' then
 if exists(select 1 from public.business_creative_video_attempts where job_id=q.video_job_id) or not exists(select 1 from public.business_creative_video_jobs where id=q.video_job_id and user_id=p_user and state='reserved') then raise exception 'queue_cancel_requires_review';end if;
 perform public.business_reconcile_video_job(p_user,q.video_job_id,'failed',0,'cancelled before provider claim');
 else
 if exists(select 1 from public.business_creative_image_attempts where job_id=q.image_job_id) or not exists(select 1 from public.business_creative_image_jobs where id=q.image_job_id and user_id=p_user and state='reserved') then raise exception 'queue_cancel_requires_review';end if;
 perform public.business_reconcile_image_job(p_user,q.image_job_id,'failed',0,'cancelled before provider claim');
 end if;
 update public.business_media_queue set state='cancelled',cancelled_at=now() where id=q.id;
 return 'cancelled';
end $$;
-- Hold entries must never be admitted to a provider until a future explicit release policy exists.
create function public.business_guard_held_media()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_TABLE_NAME='business_creative_video_attempts' then
 if exists(select 1 from public.business_media_queue where video_job_id=new.job_id) then raise exception 'queue_dispatch_disabled';end if;
 else
 if exists(select 1 from public.business_media_queue where image_job_id=new.job_id) then raise exception 'queue_dispatch_disabled';end if;
 end if;
 return new;
end $$;
create trigger business_hold_video_attempt before insert on public.business_creative_video_attempts for each row execute function public.business_guard_held_media();
create trigger business_hold_image_attempt before insert on public.business_creative_image_attempts for each row execute function public.business_guard_held_media();
revoke all on function public.business_enqueue_media(uuid,uuid,uuid,integer,text,text,jsonb,text,integer),public.business_cancel_held_media(uuid,uuid),public.business_guard_held_media() from public,anon,authenticated;
grant execute on function public.business_enqueue_media(uuid,uuid,uuid,integer,text,text,jsonb,text,integer),public.business_cancel_held_media(uuid,uuid),public.business_guard_held_media() to service_role;
