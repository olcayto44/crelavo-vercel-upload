begin;
create table if not exists public.space_design_quality_evidence(
 job_id uuid primary key references public.space_design_jobs(id),
 artifact_sha text not null check(artifact_sha ~ '^[a-f0-9]{64}$'),
 original_sha text not null check(original_sha ~ '^[a-f0-9]{64}$'),
 design_sha text not null check(design_sha ~ '^[a-f0-9]{64}$'),
 reviewed_at timestamptz not null default now()
);
alter table public.space_design_quality_evidence enable row level security;
revoke all on public.space_design_quality_evidence from public,anon,authenticated,service_role;
create or replace function public.space_design_record_quality(p_user uuid,p_job uuid,p_hash text,p_artifact text,p_original text,p_design text)
returns void language plpgsql security definer set search_path='' as $$
declare j public.space_design_jobs%rowtype; v public.space_design_views%rowtype; e public.space_design_quality_evidence%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into j from public.space_design_jobs where id=p_job and user_id=p_user and request_hash=p_hash and state='claimed' for update;
 if not found then raise exception 'quality_denied';end if;
 select a.* into v from public.space_design_job_bindings b join public.space_design_views a on a.id=b.view_id and a.user_id=b.user_id where b.job_id=p_job and b.user_id=p_user;
 if not found or v.original_sha is distinct from p_original then raise exception 'original_mismatch';end if;
 if j.action='generate' and p_artifact is distinct from p_design then raise exception 'design_mismatch';end if;
 if j.action<>'generate' and not exists(select 1 from public.space_design_job_bindings b join public.space_design_jobs s on s.id=b.reference_job_id and s.user_id=b.user_id where b.job_id=p_job and s.state='captured' and s.quality_approved and s.artifact_sha=p_design) then raise exception 'design_mismatch';end if;
 insert into public.space_design_quality_evidence(job_id,artifact_sha,original_sha,design_sha) values(p_job,p_artifact,p_original,p_design) on conflict(job_id) do nothing;
 select * into e from public.space_design_quality_evidence where job_id=p_job;
 if e.artifact_sha is distinct from p_artifact or e.original_sha is distinct from p_original or e.design_sha is distinct from p_design then raise exception 'quality_conflict';end if;
 update public.space_design_jobs set quality_approved=true,updated_at=now() where id=p_job;
end $$;
revoke all on function public.space_design_record_quality(uuid,uuid,text,text,text,text) from public,anon,authenticated,service_role;
-- Grant only after trusted artifact validation and capture evidence enforcement are reviewed.
commit;
