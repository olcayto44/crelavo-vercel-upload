
-- Test-only image attempt and immutable artifact journal. No network call.
create table public.business_creative_image_attempts (
 job_id uuid primary key references public.business_creative_image_jobs(id),
 aspect text not null check(aspect in ('1:1','16:9','4:3','3:2','2:3','3:4','9:16','21:9')),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 provider_request_id text unique check(provider_request_id ~ '^[A-Za-z0-9_-]{8,160}$'),
 state text not null default 'claimed' check(state in ('claimed','unknown','artifact_review')),
 created_at timestamptz not null default now(),
 check(state<>'artifact_review' or provider_request_id is not null)
);
create table public.business_creative_image_artifacts (
 job_id uuid primary key references public.business_creative_image_jobs(id),
 user_id uuid not null references auth.users(id),
 provider_request_id text not null unique,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 object_path text not null unique,
 byte_length bigint not null check(byte_length between 32 and 12582912),
 width integer not null, height integer not null,
 created_at timestamptz not null default now(),
 check((width,height) in ((1024,1024),(1280,720),(1152,864),(1248,832),(832,1248),(864,1152),(720,1280),(1344,576))),
 check(object_path=user_id::text||'/'||job_id::text||'/'||sha256||'.png')
);
alter table public.business_creative_image_attempts enable row level security;
alter table public.business_creative_image_artifacts enable row level security;
revoke all on public.business_creative_image_attempts,public.business_creative_image_artifacts from public,anon,authenticated;
grant select,insert,update on public.business_creative_image_attempts to service_role;
grant select,insert on public.business_creative_image_artifacts to service_role;
create function public.business_claim_image_attempt(p_user uuid,p_job uuid,p_plan text,p_hash text,p_aspect text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_image_jobs%rowtype; t public.business_creative_terms%rowtype; b public.business_creative_image_budgets%rowtype; a public.business_creative_image_tariffs%rowtype; total numeric;
begin
 if p_user is null or p_job is null or p_plan is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_aspect is null or p_aspect not in ('1:1','16:9','4:3','3:2','2:3','3:4','9:16','21:9') then raise exception 'invalid_image_attempt';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_image_jobs where id=p_job and user_id=p_user for update;
 if not found or j.state<>'reserved' or j.plan_hash<>p_plan then raise exception 'image_job_not_claimable';end if;
 select * into t from public.business_creative_terms where id=j.term_id and user_id=p_user for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() then raise exception 'creative_term_inactive';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=j.workspace_id and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 if not exists(select 1 from public.business_creative_reservations r join public.business_creative_periods p on p.id=r.period_id where r.id=j.reservation_id and r.user_id=p_user and r.status='reserved' and p.term_id=t.id and p.period_index=j.period_index and p.starts_at<=now() and p.ends_at>now()) then raise exception 'creative_reservation_inactive';end if;
 select * into b from public.business_creative_image_budgets where term_id=t.id and user_id=p_user and period_index=j.period_index for update;
 if not found or b.tariff_version<>j.tariff_version then raise exception 'creative_image_budget_unapproved';end if;
 select * into a from public.business_creative_image_tariffs where version=j.tariff_version for share;
 if not found or not a.enabled or a.max_micro_usd<>j.estimate_micro_usd then raise exception 'creative_image_tariff_changed';end if;
 select coalesce(sum(coalesce(actual_micro_usd,estimate_micro_usd)),0) into total from public.business_creative_image_jobs where term_id=t.id and period_index=j.period_index;
 if total>b.cap_micro_usd then raise exception 'creative_image_cost_limit';end if;
 perform public.business_check_media_budget(p_user,t.id,j.period_index,0);
 -- Trusted caller must rederive the complete plan hash from the original approved brief.
 insert into public.business_creative_image_attempts(job_id,request_hash,aspect) values(p_job,p_hash,p_aspect) on conflict(job_id) do nothing;
 return found;
end $$;
create function public.business_observe_image_attempt(p_user uuid,p_job uuid,p_state text,p_receipt text)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_image_jobs%rowtype; a public.business_creative_image_attempts%rowtype;
begin
 if p_state is null or p_state not in ('unknown','artifact_review') or (p_state='artifact_review' and p_receipt is null) or (p_receipt is not null and p_receipt !~ '^[A-Za-z0-9_-]{8,160}$') then raise exception 'invalid_image_observation';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_image_jobs where id=p_job and user_id=p_user for update;
 if not found or j.state not in ('reserved','reconciliation_required') then raise exception 'image_job_not_observable';end if;
 select * into a from public.business_creative_image_attempts where job_id=p_job for update;
 if not found then raise exception 'image_attempt_missing';end if;
 if a.state=p_state and a.provider_request_id is not distinct from p_receipt then return a.state;end if;
 if a.state='artifact_review' or (a.provider_request_id is not null and a.provider_request_id is distinct from p_receipt) then raise exception 'image_observation_conflict';end if;
 update public.business_creative_image_attempts set state=p_state,provider_request_id=p_receipt where job_id=p_job;
 update public.business_creative_image_jobs set state='reconciliation_required' where id=p_job;
 return p_state;
end $$;
create function public.business_record_image_artifact(p_user uuid,p_job uuid,p_receipt text,p_sha text,p_bytes bigint,p_width integer,p_height integer)
returns text language plpgsql security invoker set search_path='' as $$
declare j public.business_creative_image_jobs%rowtype; a public.business_creative_image_attempts%rowtype; old public.business_creative_image_artifacts%rowtype; path text; expected text;
begin
 if p_user is null or p_job is null or p_receipt is null or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 32 and 12582912 or p_width is null or p_height is null then raise exception 'invalid_image_artifact';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into j from public.business_creative_image_jobs where id=p_job and user_id=p_user for update;
 if not found or j.state<>'reconciliation_required' then raise exception 'image_artifact_job_unverified';end if;
 select * into a from public.business_creative_image_attempts where job_id=p_job and state='artifact_review' and provider_request_id=p_receipt;
 if not found then raise exception 'image_artifact_receipt_unverified';end if;
 expected:=case a.aspect when '1:1' then '1024x1024' when '16:9' then '1280x720' when '4:3' then '1152x864' when '3:2' then '1248x832' when '2:3' then '832x1248' when '3:4' then '864x1152' when '9:16' then '720x1280' when '21:9' then '1344x576' end;
 if expected<>p_width::text||'x'||p_height::text then raise exception 'image_artifact_dimensions_mismatch';end if;
 path:=p_user::text||'/'||p_job::text||'/'||p_sha||'.png';
 select * into old from public.business_creative_image_artifacts where job_id=p_job;
 if found then
 if old.user_id<>p_user or old.provider_request_id<>p_receipt or old.sha256<>p_sha or old.byte_length<>p_bytes or old.width<>p_width or old.height<>p_height then raise exception 'image_artifact_conflict';end if;return path;
 end if;
 insert into public.business_creative_image_artifacts(job_id,user_id,provider_request_id,sha256,object_path,byte_length,width,height) values(p_job,p_user,p_receipt,p_sha,path,p_bytes,p_width,p_height);
 return path;
end $$;
create function public.business_require_image_artifact()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.state='settled' and old.state is distinct from new.state and not exists(select 1 from public.business_creative_image_artifacts f join public.business_creative_image_attempts a on a.job_id=f.job_id and a.provider_request_id=f.provider_request_id and a.state='artifact_review' where f.job_id=new.id and f.user_id=new.user_id) then raise exception 'image_delivery_artifact_required';end if;
 return new;
end $$;
create trigger business_verified_image_delivery before update of state on public.business_creative_image_jobs for each row execute function public.business_require_image_artifact();
revoke all on function public.business_claim_image_attempt(uuid,uuid,text,text,text),public.business_observe_image_attempt(uuid,uuid,text,text),public.business_record_image_artifact(uuid,uuid,text,text,bigint,integer,integer),public.business_require_image_artifact() from public,anon,authenticated;
grant execute on function public.business_claim_image_attempt(uuid,uuid,text,text,text),public.business_observe_image_attempt(uuid,uuid,text,text),public.business_record_image_artifact(uuid,uuid,text,text,bigint,integer,integer),public.business_require_image_artifact() to service_role;
-- Isolated PNG bucket; never alter the existing video bucket's MIME restrictions.
create policy business_private_image_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'business-creative-images-private') with check(bucket_id<>'business-creative-images-private');
