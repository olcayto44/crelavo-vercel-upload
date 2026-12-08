-- ISOLATED ACCEPTANCE ONLY. Do not install in the production database.
begin;
create table if not exists public.studio_special_edit_attempts (
 id uuid primary key,
 user_id uuid not null,
 project_id uuid not null,
 asset_id uuid not null,
 operation text not null check(operation in ('enhance','background','object','subtitles')),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 max_micro_usd integer not null check(max_micro_usd between 1 and 500000),
 release_expires_at timestamptz not null,
 operator_approved boolean not null default false,
 state text not null default 'prepared' check(state in ('prepared','submitting','submitted','submission_unknown','processing','completed_review','failed_review')),
 provider_task_id uuid unique,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((state in ('prepared','submitting','submission_unknown') and provider_task_id is null) or (state in ('submitted','processing','completed_review','failed_review') and provider_task_id is not null))
);
alter table public.studio_special_edit_attempts enable row level security;
revoke all on table public.studio_special_edit_attempts from public,anon,authenticated,service_role;
grant select,insert,update on table public.studio_special_edit_attempts to service_role;
create or replace function public.studio_special_edit_claim(p_id uuid,p_hash text)
returns boolean language plpgsql set search_path='' as $$
begin
 -- Serialize the bounded isolated provider lane. No automatic retry of an uncertain submission.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('isolated-special-edit-provider-v1',0));
 if exists(select 1 from public.studio_special_edit_attempts where state in ('submitting','submission_unknown','submitted','processing','completed_review','failed_review')) then return false; end if;
 update public.studio_special_edit_attempts set state='submitting',updated_at=now()
 where id=p_id and request_hash=p_hash and state='prepared' and operator_approved and release_expires_at>now() and release_expires_at<=now()+interval '30 minutes';
 return found;
end $$;
create or replace function public.studio_special_edit_observe(p_id uuid,p_hash text,p_state text,p_task uuid)
returns boolean language plpgsql set search_path='' as $$
begin
 update public.studio_special_edit_attempts set state=p_state,provider_task_id=p_task,updated_at=now()
 where id=p_id and request_hash=p_hash and (
  (state='submitting' and ((p_state='submission_unknown' and p_task is null) or (p_state='submitted' and p_task is not null)))
  or (state in ('submitted','processing') and p_state in ('processing','completed_review','failed_review') and p_task=provider_task_id)
 );
 return found;
end $$;
revoke all on function public.studio_special_edit_claim(uuid,text) from public,anon,authenticated,service_role;
revoke all on function public.studio_special_edit_observe(uuid,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_edit_claim(uuid,text) to service_role;
grant execute on function public.studio_special_edit_observe(uuid,text,text,uuid) to service_role;
commit;
