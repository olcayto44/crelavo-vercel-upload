begin;
-- Local worker only. No tariff, provider, or customer reservation is activated here.
create or replace function public.space_design_lease_supported(p_token uuid,p_actions text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare chosen uuid; j public.space_design_jobs%rowtype;
begin
 if p_token is null or p_actions is null or cardinality(p_actions)<1 or cardinality(p_actions)>6 or array_position(p_actions,null) is not null or not (p_actions <@ array['generate','hd','2k','4k','presentation','transition']::text[]) then raise exception 'invalid_lease_actions';end if;
 select q.job_id into chosen from public.space_design_queue q
 join public.space_design_jobs s on s.id=q.job_id
 join public.space_design_tariffs t on t.action=s.action and t.enabled
 where s.state='reserved' and s.action=any(p_actions) and (q.leased_until is null or q.leased_until<now())
 order by q.created_at,q.job_id limit 1 for update of q skip locked;
 if not found then return null;end if;
 update public.space_design_queue set lease_token=p_token,leased_until=now()+interval '2 minutes' where job_id=chosen;
 select * into j from public.space_design_jobs where id=chosen;
 return jsonb_build_object('jobId',j.id,'userId',j.user_id,'requestHash',j.request_hash,'action',j.action,'leaseToken',p_token);
end $$;
-- Claimed jobs are never re-leased. After claim the token remains the immutable owner,
-- even if its original pre-claim expiry passes during a long operation.
create or replace function public.space_design_assert_local_lease(p_user uuid,p_job uuid,p_hash text,p_token uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_token is null then raise exception 'lease_required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('space-design:'||p_job::text,0));
 perform 1 from public.space_design_jobs j join public.space_design_queue q on q.job_id=j.id
 where j.id=p_job and j.user_id=p_user and j.request_hash=p_hash and j.action in ('generate','hd','2k','4k','presentation','transition')
 and j.state in ('claimed','captured') and q.lease_token=p_token for update of j;
 if not found then raise exception 'local_lease_denied';end if;
end $$;
create or replace function public.space_design_record_leased_quality(p_user uuid,p_job uuid,p_hash text,p_token uuid,p_artifact text,p_original text,p_design text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.space_design_assert_local_lease(p_user,p_job,p_hash,p_token);
 perform public.space_design_record_quality(p_user,p_job,p_hash,p_artifact,p_original,p_design);
end $$;
create or replace function public.space_design_settle_leased(p_user uuid,p_job uuid,p_hash text,p_token uuid,p_sha text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare settled jsonb;
begin
 perform public.space_design_assert_local_lease(p_user,p_job,p_hash,p_token);
 settled:=public.space_design_wallet_transition(p_user,p_job,'capture',p_hash,null,p_sha);
 if settled->>'state' is distinct from 'captured' then raise exception 'capture_unconfirmed';end if;
 perform public.space_design_publish_bound_output(p_user,p_job);
 return settled;
end $$;
create or replace function public.space_design_reconcile_leased(p_user uuid,p_job uuid,p_hash text,p_token uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform public.space_design_assert_local_lease(p_user,p_job,p_hash,p_token);
 return public.space_design_wallet_transition(p_user,p_job,'reconcile',p_hash);
end $$;
revoke all on function public.space_design_lease_supported(uuid,text[]),public.space_design_assert_local_lease(uuid,uuid,text,uuid),public.space_design_record_leased_quality(uuid,uuid,text,uuid,text,text,text),public.space_design_settle_leased(uuid,uuid,text,uuid,text),public.space_design_reconcile_leased(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
-- Only the trusted server role needs the scoped worker calls; raw wallet and quality RPCs remain revoked.
grant execute on function public.space_design_lease_supported(uuid,text[]),public.space_design_claim_leased(uuid,uuid,text,uuid),public.space_design_record_leased_quality(uuid,uuid,text,uuid,text,text,text),public.space_design_settle_leased(uuid,uuid,text,uuid,text),public.space_design_reconcile_leased(uuid,uuid,text,uuid),public.space_design_presentation_pages(uuid,uuid) to service_role;
grant select on public.space_design_job_bindings to service_role;
-- Output registration must flow from the immutable binding through atomic settlement.
revoke execute on function public.space_design_register_output(uuid,uuid,uuid,text,uuid) from service_role;
revoke execute on function public.space_design_publish_bound_output(uuid,uuid) from service_role;
commit;
