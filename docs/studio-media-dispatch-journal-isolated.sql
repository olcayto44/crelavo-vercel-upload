-- Isolated only; durable one-attempt journal. Trusted service stores the reviewed
-- request hash before claim. No provider calls and no live wallet activation.
create table public.studio_media_dispatch_attempts (
 job_id uuid primary key references public.studio_media_rehearsal_jobs(id),
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 provider text not null check(provider in ('heygen','elevenlabs')),
 state text not null default 'prepared' check(state in ('prepared','claimed','accepted','reconcile_required')),
 provider_request_id text check(provider_request_id ~ '^[A-Za-z0-9_-]{1,160}$'),
 claimed_at timestamptz, receipt_at timestamptz,
 unique(provider,provider_request_id),
 check((state='accepted')=(provider_request_id is not null)),
 check(state='prepared' or claimed_at is not null)
);
alter table public.studio_media_dispatch_attempts enable row level security;
revoke all on public.studio_media_dispatch_attempts from public,anon,authenticated;
grant select,insert,update on public.studio_media_dispatch_attempts to service_role;
create function public.studio_media_claim_dispatch(p_user uuid,p_job uuid,p_approval text,p_hash text,p_provider text)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare j public.studio_media_rehearsal_jobs%rowtype; a public.studio_media_dispatch_attempts%rowtype;
begin
 select * into j from public.studio_media_rehearsal_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or j.state<>'reserved' or p_hash is null or p_provider is null then return false;end if;
 if (j.operation='narration' and p_provider<>'elevenlabs') or (j.operation<>'narration' and p_provider<>'heygen') then return false;end if;
 select * into a from public.studio_media_dispatch_attempts where job_id=p_job for update;
 if not found or a.state<>'prepared' or a.request_hash is distinct from p_hash or a.provider is distinct from p_provider then return false;end if;
 if public.studio_media_rehearsal_transition(p_user,p_job,p_approval,'claim')<>'claimed' then return false;end if;
 update public.studio_media_dispatch_attempts set state='claimed',claimed_at=now() where job_id=p_job;
 return true;
end; $fn$;
create function public.studio_media_record_dispatch(p_user uuid,p_job uuid,p_approval text,p_hash text,p_provider_id text)
returns boolean language plpgsql security invoker set search_path='' as $fn$
declare j public.studio_media_rehearsal_jobs%rowtype; a public.studio_media_dispatch_attempts%rowtype;
begin
 select * into j from public.studio_media_rehearsal_jobs where id=p_job and user_id=p_user and approval_hash=p_approval for update;
 if not found or j.state<>'claimed' or p_hash is null then return false;end if;
 select * into a from public.studio_media_dispatch_attempts where job_id=p_job for update;
 if not found or a.state<>'claimed' or a.request_hash is distinct from p_hash then return false;end if;
 if p_provider_id is not null and p_provider_id !~ '^[A-Za-z0-9_-]{1,160}$' then return false;end if;
 if p_provider_id is null then
  update public.studio_media_dispatch_attempts set state='reconcile_required',receipt_at=now() where job_id=p_job;
  update public.studio_media_rehearsal_jobs set state='reconcile_required' where id=p_job;
 else
  update public.studio_media_dispatch_attempts set state='accepted',provider_request_id=p_provider_id,receipt_at=now() where job_id=p_job;
  update public.studio_media_rehearsal_jobs set provider_request_id=p_provider_id where id=p_job;
 end if;
 return true;
end; $fn$;
revoke all on function public.studio_media_claim_dispatch(uuid,uuid,text,text,text),public.studio_media_record_dispatch(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.studio_media_claim_dispatch(uuid,uuid,text,text,text),public.studio_media_record_dispatch(uuid,uuid,text,text,text) to service_role;
