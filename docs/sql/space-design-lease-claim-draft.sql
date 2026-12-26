begin;
create or replace function public.space_design_claim_leased(p_user uuid,p_job uuid,p_hash text,p_token uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.space_design_queue%rowtype;
begin
 if p_token is null then raise exception 'lease_required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 select * into q from public.space_design_queue where job_id=p_job for update;
 if not found or q.lease_token is distinct from p_token or q.leased_until is null or q.leased_until<=now() then raise exception 'lease_expired_or_invalid';end if;
 return public.space_design_wallet_transition(p_user,p_job,'claim',p_hash,null,null);
end $$;
revoke all on function public.space_design_claim_leased(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
-- Keep direct wallet claim inaccessible to worker credentials. Enable scoped RPC after tests.
commit;
