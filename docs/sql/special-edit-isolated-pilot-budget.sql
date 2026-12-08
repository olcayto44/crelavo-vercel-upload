begin;
alter table public.studio_special_edit_attempts add column if not exists verified_cost_micro_usd integer check(verified_cost_micro_usd>0 and verified_cost_micro_usd<=max_micro_usd);
alter table public.studio_special_edit_attempts add column if not exists billing_evidence_sha256 text check(billing_evidence_sha256 ~ '^[a-f0-9]{64}$');
create or replace function public.studio_special_edit_claim(p_id uuid,p_hash text)
returns boolean language plpgsql set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('isolated-special-edit-provider-v1',0));
 if exists(select 1 from public.studio_special_edit_attempts where state in ('submitting','submission_unknown','submitted','processing','failed_review') or (state='completed_review' and (verified_cost_micro_usd is null or billing_evidence_sha256 is null))) then return false;end if;
 update public.studio_special_edit_attempts j set state='submitting',updated_at=now()
 where j.id=p_id and j.request_hash=p_hash and j.state='prepared' and j.operator_approved and j.release_expires_at>now() and j.release_expires_at<=now()+interval '30 minutes'
 and not exists(select 1 from public.studio_special_edit_attempts x where x.operation=j.operation and x.id<>j.id and x.state<>'prepared')
 and j.max_micro_usd+coalesce((select sum(x.verified_cost_micro_usd) from public.studio_special_edit_attempts x where x.id<>j.id),0)<=500000;
 return found;
end $$;
revoke all on function public.studio_special_edit_claim(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_special_edit_claim(uuid,text) to service_role;
commit;