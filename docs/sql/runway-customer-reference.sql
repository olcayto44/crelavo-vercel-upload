-- Optional first-frame binding. Existing text jobs and settlement RPC unchanged.
begin;
alter table public.studio_runway_customer_jobs add column if not exists reference_id uuid, add column if not exists reference_sha256 text;
alter table public.studio_runway_customer_jobs add constraint runway_reference_pair check ((reference_id is null and reference_sha256 is null) or (reference_id is not null and reference_sha256 is not null and reference_sha256 ~ '^[a-f0-9]{64}$'));
create function public.studio_runway_reference_reserve(p_user uuid,p_id uuid,p_hash text,p_prompt text,p_ref uuid,p_sha text)
returns jsonb language plpgsql security invoker set search_path='' as $f$
declare j public.studio_runway_customer_jobs%rowtype; outcome jsonb;
begin
 if p_user is null or p_id is null or p_ref is null or coalesce(p_sha,'')!~'^[a-f0-9]{64}$' then raise exception 'runway_reference_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-runway-customer-v1',0));
 select * into j from public.studio_runway_customer_jobs where id=p_id for update;
 if found then
  if j.user_id is distinct from p_user or j.plan_hash is distinct from p_hash or j.prompt is distinct from p_prompt or j.reference_id is distinct from p_ref or j.reference_sha256 is distinct from p_sha then raise exception 'runway_request_conflict';end if;
  return jsonb_build_object('state',j.state,'credits',j.credits,'idempotent',true);
 end if;
 if not exists(select 1 from public.studio_assets a join public.studio_projects s on s.id=a.project_id and s.user_id=p_user and s.category='elements' join storage.buckets b on b.id=a.bucket_id and b.public=false where a.id=p_ref and a.user_id=p_user and a.kind='reference' and a.bucket_id='studio-private' and a.metadata->'permission'='true'::jsonb and a.metadata->>'referenceKind' in ('character','product','location','wardrobe','style','reference') and a.content_type in ('image/png','image/jpeg','image/webp') and a.byte_size between 1 and 4194304) then raise exception 'runway_reference_invalid';end if;
 outcome:=public.studio_runway_customer_transition(p_user,p_id,'reserve',p_hash,p_prompt);
 if outcome->>'state' is distinct from 'reserved' or outcome->>'idempotent'='true' then raise exception 'runway_reference_reserve_unconfirmed';end if;
 update public.studio_runway_customer_jobs set reference_id=p_ref,reference_sha256=p_sha where id=p_id and user_id=p_user and state='reserved' and reference_id is null;
 if not found then raise exception 'runway_reference_reserve_unconfirmed';end if;
 return outcome;
end $f$;
revoke all on function public.studio_runway_reference_reserve(uuid,uuid,text,text,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_runway_reference_reserve(uuid,uuid,text,text,uuid,text) to service_role;
commit;
