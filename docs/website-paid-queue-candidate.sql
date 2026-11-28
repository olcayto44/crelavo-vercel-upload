-- Additive production candidate: no wallet, Whop, user or provider mutation.
-- Apply first to the isolated database; do not enable runtime until acceptance.
begin;
create table public.website_paid_jobs (
 production_id uuid primary key references public.production_requests(id),
 user_id uuid not null references auth.users(id),
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 credits integer not null check(credits between 1 and 100000),
 state text not null default 'queued' check(state in ('queued','waiting_credits','claimed','ready','review','cancelled','expired')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 next_check_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours')
);
alter table public.website_paid_jobs enable row level security;
revoke all on public.website_paid_jobs from public,anon,authenticated,service_role;
grant select,update on public.website_paid_jobs to service_role;
create index website_paid_jobs_due on public.website_paid_jobs(next_check_at,production_id) where state in ('queued','waiting_credits');
create function public.website_paid_queue_submit(p_user uuid,p_production uuid,p_hash text,p_credits integer) returns text language plpgsql security invoker set search_path='' as $f$
declare p public.production_requests%rowtype; j public.website_paid_jobs%rowtype;
begin
 select * into p from public.production_requests where id=p_production and user_id=p_user and production_type='website' for update;
 if not found or p.estimated_credits is distinct from p_credits or p.output_json->'websiteAssistant'->>'planHash' is distinct from p_hash or p.output_json->'websiteAssistant'->>'approvedHash' is distinct from p_hash or p.output_json->'websiteAssistant'->>'credits' is distinct from p_credits::text then return 'denied';end if;
 select * into j from public.website_paid_jobs where production_id=p_production for update;
 if found then
  if j.user_id is distinct from p_user or j.plan_hash is distinct from p_hash or j.credits is distinct from p_credits then return 'denied';end if;
  return j.state;
 end if;
 if p.status is distinct from 'pending' or p.reserved_credits is distinct from 0 or p.output_json->'websiteAssistant'->>'phase' is distinct from 'approved' then return 'denied';end if;
 insert into public.website_paid_jobs(production_id,user_id,plan_hash,credits) values(p_production,p_user,p_hash,p_credits);
 return 'queued';
end $f$;
grant insert on public.website_paid_jobs to service_role;
revoke all on function public.website_paid_queue_submit(uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.website_paid_queue_submit(uuid,uuid,text,integer) to service_role;
commit;
