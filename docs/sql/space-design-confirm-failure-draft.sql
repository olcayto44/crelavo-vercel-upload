begin;
create or replace function public.space_design_confirm_failure(p_user uuid,p_job uuid,p_hash text,p_receipt text,p_outcome text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare j public.space_design_jobs%rowtype; e public.space_design_failure_evidence%rowtype;
begin
 if coalesce(p_receipt,'') !~ '^[a-f0-9]{64}$' or coalesce(p_outcome,'') not in ('confirmed_failed','confirmed_not_submitted') then raise exception 'invalid_evidence';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job and user_id=p_user and request_hash=p_hash for update;
 if not found or j.state not in ('reconcile_required','refunded') then raise exception 'failure_scope_invalid';end if;
 if j.state='refunded' then
 select * into e from public.space_design_failure_evidence where job_id=p_job;
 if not found or e.receipt_hash is distinct from p_receipt or e.outcome is distinct from p_outcome then raise exception 'failure_conflict';end if;
 return jsonb_build_object('state','refunded','idempotent',true);
 end if;
 insert into public.space_design_failure_evidence(job_id,receipt_hash,outcome) values(p_job,p_receipt,p_outcome) on conflict(job_id) do nothing;
 select * into e from public.space_design_failure_evidence where job_id=p_job;
 if e.receipt_hash is distinct from p_receipt or e.outcome is distinct from p_outcome then raise exception 'failure_conflict';end if;
 return public.space_design_release_failed(p_user,p_job,p_hash);
end $$;
revoke all on function public.space_design_confirm_failure(uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
-- Trusted reconciliation must independently verify terminal provider evidence before calling.
-- No grant or live activation until rollback and replay tests pass.
commit;
