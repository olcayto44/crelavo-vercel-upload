begin;
create table if not exists public.studio_runway_tagged_acceptance (
 singleton boolean primary key check(singleton),state text not null check(state in ('pending','claimed','submitted','reading','artifact_validated','review')),
 expires_at timestamptz not null,request_id uuid,cap_micro_usd integer not null check(cap_micro_usd=600000),claimed_at timestamptz,completed_at timestamptz,evidence jsonb
);
alter table public.studio_runway_tagged_acceptance enable row level security;
revoke all on public.studio_runway_tagged_acceptance from public,anon,authenticated,service_role;
grant select,update on public.studio_runway_tagged_acceptance to service_role;
commit;