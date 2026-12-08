begin;
create table if not exists public.studio_customer_reviews(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 source_kind text not null check(source_kind in ('render','edit')),
 source_id uuid not null,
 category text not null check(category in ('video_tools','video_clipping','upscale','enhance','background','object','subtitles')),
 rating smallint not null check(rating between 1 and 5),
 author_name text not null check(char_length(btrim(author_name)) between 2 and 60),
 review_text text not null default '' check(char_length(review_text)<=1000),
 status text not null default 'pending' check(status in ('pending','published','hidden','withdrawn')),
 moderation_reason text check(moderation_reason in ('spam','privacy','abuse','not_genuine')),
 created_at timestamptz not null default now(),
 moderated_at timestamptz,
 unique(source_kind,source_id)
);
alter table public.studio_customer_reviews enable row level security;
revoke all on table public.studio_customer_reviews from public,anon,authenticated,service_role;
grant select,insert,update on table public.studio_customer_reviews to service_role;
create index if not exists studio_customer_reviews_public_idx on public.studio_customer_reviews(status,created_at desc);
create schema if not exists crelavo_review_private;
revoke all on schema crelavo_review_private from public,anon,authenticated,service_role;
grant usage on schema crelavo_review_private to service_role;
-- Only returns a boolean to the trusted server role; no user rows are exposed.
create or replace function crelavo_review_private.eligible_account(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null
 and not(coalesce(u.raw_app_meta_data,'{}'::jsonb) ? 'crelavo_fixture')
 and coalesce(u.raw_app_meta_data->>'role','')<>'admin'
 and coalesce(u.email,'') not like '%@example.com')
$$;
revoke all on function crelavo_review_private.eligible_account(uuid) from public,anon,authenticated,service_role;
grant execute on function crelavo_review_private.eligible_account(uuid) to service_role;
create or replace function public.studio_review_eligible(p_user uuid)
returns table(source_kind text,source_id uuid,category text,completed_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select 'render'::text,r.id,p.category,r.finished_at
 from public.studio_render_jobs r join public.studio_projects p on p.id=r.project_id and p.user_id=r.user_id
 join storage.objects o on o.bucket_id='studio-private' and o.name=r.output_path
 join storage.buckets b on b.id=o.bucket_id and not b.public
 where r.user_id=p_user and r.status='ready' and r.format='mp4' and r.finished_at is not null
 and p.category in ('video_tools','video_clipping') and r.output_bucket='studio-private'
 and r.output_path=r.user_id::text||'/'||r.project_id::text||'/renders/'||r.id::text||'.mp4'
 and crelavo_review_private.eligible_account(p_user)
 union all
 select 'edit'::text,r.id,r.operation,r.updated_at
 from public.studio_video_edit_reservations r join public.studio_video_edit_artifacts a on a.reservation_id=r.id
 join public.studio_video_edit_attempts t on t.reservation_id=r.id and t.provider_task_id=a.task_id and t.state='completed_review'
 join public.studio_video_edit_cost_receipts c on c.reservation_id=r.id and c.task_id=a.task_id and c.outcome='delivered'
 join storage.objects o on o.bucket_id='studio-video-edit-results' and o.name=a.object_path
 join storage.buckets b on b.id=o.bucket_id and not b.public
 where r.user_id=p_user and r.state='settled' and c.actual_micro_usd>0 and c.actual_micro_usd<=r.estimated_micro_usd
 and r.operation in ('upscale','enhance','background','object','subtitles') and a.object_path=r.user_id::text||'/'||r.project_id::text||'/'||r.id::text||'.mp4'
 and crelavo_review_private.eligible_account(p_user)
 order by 4 desc limit 50
$$;
create or replace function public.studio_review_submit(p_user uuid,p_kind text,p_source uuid,p_rating integer,p_author text,p_text text)
returns text language plpgsql security invoker set search_path='' as $$
declare cat text;
begin
 select e.category into cat from public.studio_review_eligible(p_user) e where e.source_kind=p_kind and e.source_id=p_source;
 if cat is null then return 'ineligible';end if;
 insert into public.studio_customer_reviews(user_id,source_kind,source_id,category,rating,author_name,review_text)
 values(p_user,p_kind,p_source,cat,p_rating,btrim(p_author),btrim(coalesce(p_text,'')))
 on conflict do nothing;
 if found then return 'pending';end if;
 return 'already_reviewed';
end $$;
revoke all on function public.studio_review_eligible(uuid) from public,anon,authenticated,service_role;
revoke all on function public.studio_review_submit(uuid,text,uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_review_eligible(uuid),public.studio_review_submit(uuid,text,uuid,integer,text,text) to service_role;
commit;
