-- Additive, server-only provider evidence. No wallet/payment changes.
begin;
create table public.website_provider_usage (
 production_id uuid not null references public.production_requests(id),
 user_id uuid not null references auth.users(id),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 operation text not null check(operation ~ '^(text-[12]|image-[a-z][a-z0-9-]{0,48})$'),
 state text not null check(state in ('claimed','metered','uncertain')),
 ceiling_micro_usd integer not null check(ceiling_micro_usd between 1 and 50000),
 estimated_micro_usd integer check(estimated_micro_usd between 1 and ceiling_micro_usd),
 provider_request_id text unique,
 receipt jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(production_id,operation),
 check((state='metered')=(estimated_micro_usd is not null and provider_request_id is not null and receipt is not null))
);
alter table public.website_provider_usage enable row level security;
revoke all on public.website_provider_usage from public,anon,authenticated,service_role;
grant select,insert,update on public.website_provider_usage to service_role;
create function public.website_provider_usage_ready() returns boolean language sql stable security invoker set search_path='' as $$select true$$;
create function public.website_provider_usage_record(p_user uuid,p_production uuid,p_hash text,p_operation text,p_action text,p_ceiling integer,p_receipt jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare p public.production_requests%rowtype; h public.website_credit_reservations%rowtype; j public.website_provider_usage%rowtype; est integer; rid text;
begin
 if p_operation is null or p_operation !~ '^(text-[12]|image-[a-z][a-z0-9-]{0,48})$' or p_action is null or p_action not in ('start','metered','uncertain') or p_ceiling is null or p_ceiling not between 1 and 50000 or p_receipt is null or jsonb_typeof(p_receipt)<>'object' or octet_length(p_receipt::text)>16000 then return false;end if;
 select * into p from public.production_requests where id=p_production and user_id=p_user and production_type='website' for update;
 if not found or p.output_json->'websiteAssistant'->>'phase' is distinct from 'generating' or p.output_json->'websiteAssistant'->>'planHash' is distinct from p_hash or p.output_json->'websiteAssistant'->>'approvedHash' is distinct from p_hash then return false;end if;
 select * into h from public.website_credit_reservations where production_id=p_production and user_id=p_user for update;
 if not found or h.plan_hash is distinct from p_hash or h.state is distinct from 'reserved' then return false;end if;
 select * into j from public.website_provider_usage where production_id=p_production and operation=p_operation for update;
 if p_action='start' then
  if found or (select coalesce(sum(ceiling_micro_usd),0) from public.website_provider_usage where production_id=p_production)+p_ceiling>250000 then return false;end if;
  insert into public.website_provider_usage(production_id,user_id,plan_hash,operation,state,ceiling_micro_usd) values(p_production,p_user,p_hash,p_operation,'claimed',p_ceiling);
  return true;
 end if;
 if not found or j.user_id is distinct from p_user or j.plan_hash is distinct from p_hash or j.state is distinct from 'claimed' or j.ceiling_micro_usd is distinct from p_ceiling then return false;end if;
 if p_action='uncertain' then update public.website_provider_usage set state='uncertain',updated_at=now() where production_id=p_production and operation=p_operation;return true;end if;
 if p_receipt->>'provider' is distinct from 'openai' then return false;end if;
 if p_operation like 'text-%' then
  if p_receipt->>'model' is distinct from 'gpt-6.1-terra' or p_receipt->>'policyVersion' is distinct from 'website-paid-v2' or coalesce(p_receipt->>'inputTokens','') !~ '^[0-9]{1,5}$' or coalesce(p_receipt->>'outputTokens','') !~ '^[0-9]{1,4}$' or coalesce(p_receipt->>'copyHash','') !~ '^[a-f0-9]{64}$' then return false;end if;
  if (p_receipt->>'inputTokens')::integer not between 1 and 12000 or (p_receipt->>'outputTokens')::integer not between 1 and 1200 then return false;end if;
  est=(p_receipt->>'inputTokens')::integer*3+(p_receipt->>'outputTokens')::integer*5;
  if p_receipt->>'estimatedMicroUSD' is distinct from est::text then return false;end if;
  rid=p_receipt->>'requestId';
 else
  if p_receipt->>'model' is distinct from 'gpt-image-2.6-flare' or p_receipt->>'costState' is distinct from 'pending_reconciliation' or coalesce(p_receipt->>'sha256','') !~ '^[a-f0-9]{64}$' or coalesce(p_receipt->'usage'->>'textTokens','') !~ '^[0-9]{1,6}$' or coalesce(p_receipt->'usage'->>'outputTokens','') !~ '^[0-9]{1,6}$' then return false;end if;
  est=(p_receipt->'usage'->>'textTokens')::integer*5+(p_receipt->'usage'->>'outputTokens')::integer*30;
  if est>40000 then return false;end if;
  rid=p_receipt->>'providerRequestId';
 end if;
 if coalesce(rid,'') !~ '^[A-Za-z0-9_-]{8,200}$' or est not between 1 and j.ceiling_micro_usd then return false;end if;
 update public.website_provider_usage set state='metered',estimated_micro_usd=est,provider_request_id=rid,receipt=p_receipt,updated_at=now() where production_id=p_production and operation=p_operation;
 return true;
end $$;
revoke all on function public.website_provider_usage_ready(),public.website_provider_usage_record(uuid,uuid,text,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.website_provider_usage_ready(),public.website_provider_usage_record(uuid,uuid,text,text,text,integer,jsonb) to service_role;
commit;
