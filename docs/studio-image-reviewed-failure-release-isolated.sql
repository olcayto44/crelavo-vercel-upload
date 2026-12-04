-- ISOLATED TEST DRAFT ONLY. No live migration, external evidence connector or public endpoint.
-- Reviewed independent provider evidence, not a timeout or an estimated tariff.
begin;
create table public.studio_image_no_charge_evidence (
 request_id uuid primary key references public.studio_image_operations(request_id),
 provider_request_id text not null unique check(provider_request_id ~ '^[A-Za-z0-9_-]{8,160}$'),
 evidence_ref text not null unique check(evidence_ref ~ '^[A-Za-z0-9._:-]{8,160}$'),
 evidence_sha256 text not null check(evidence_sha256 ~ '^[a-f0-9]{64}$'),
 source text not null check(source in ('reviewed_provider_invoice','reviewed_provider_usage')),
 outcome text not null check(outcome='terminal_no_output_no_charge'),
 actual_micro_usd integer not null check(actual_micro_usd=0),
 reviewed_at timestamptz not null default now()
);
alter table public.studio_image_no_charge_evidence enable row level security;
revoke all on public.studio_image_no_charge_evidence from public,anon,authenticated,service_role;
grant select,insert on public.studio_image_no_charge_evidence to service_role;
create function public.studio_image_release_reviewed_failure(p_user uuid,p_request uuid,p_hash text,p_plan jsonb) returns text
language plpgsql security invoker set search_path=pg_catalog,public as $$
declare o public.studio_image_operations%rowtype; w public.credit_balances%rowtype; e public.studio_image_no_charge_evidence%rowtype;
begin
 select * into o from public.studio_image_operations where request_id=p_request and user_id=p_user for update;
 if not found or o.plan_hash is distinct from p_hash or o.plan is distinct from p_plan then return 'denied';end if;
 if not exists(select 1 from public.production_requests where id=o.project_id and user_id=p_user and production_type='image') then return 'denied';end if;
 if o.state='released' and o.failure_code='reviewed_terminal_no_charge' then return 'already_released';end if;
 if o.state<>'reconcile_required' or o.provider_request_id is null or o.receipt is not null or o.artifact is not null or o.actual_micro_usd is not null then return 'denied';end if;
 -- Unknown provider outcome remains held unless exact independent no-charge evidence is present.
 select * into e from public.studio_image_no_charge_evidence where request_id=p_request;
 if not found or e.provider_request_id is distinct from o.provider_request_id then return 'cost_evidence_required';end if;
 if exists(select 1 from public.studio_image_cost_evidence c where c.request_id=p_request or c.provider_request_id=o.provider_request_id or c.evidence_ref=e.evidence_ref) then return 'reconcile_required';end if;
 select * into w from public.credit_balances where user_id=p_user for update;
 if not found or w.reserved<o.credits or w.balance<w.reserved or w.reserved<0
 or w.balance<>w.current_subscription_credits+w.rolled_over_credits+w.topup_credits+w.bonus_credits
 or least(w.current_subscription_credits,w.rolled_over_credits,w.topup_credits,w.bonus_credits)<0
 or o.credit_period is distinct from jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at)
 or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now())
 or (w.topup_credits>0 and w.topup_expires_at is not null and w.topup_expires_at<=now()) then return 'reconcile_required';end if;
 update public.credit_balances set reserved=reserved-o.credits,updated_at=now() where user_id=p_user;
 update public.studio_image_operations set state='released',actual_micro_usd=0,failure_code='reviewed_terminal_no_charge',finalized_at=now(),updated_at=now() where request_id=p_request;
 insert into public.credit_events(user_id,type,amount,note) values(p_user,'refund',o.credits,'studio-image:'||p_request::text);
 return 'released';
end $$;
revoke all on function public.studio_image_release_reviewed_failure(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.studio_image_release_reviewed_failure(uuid,uuid,text,jsonb) to service_role;
commit;
