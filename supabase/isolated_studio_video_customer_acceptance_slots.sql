-- Isolated Supabase project only. No customer accounts or production deployment may use this fixture table.
create table public.studio_video_isolated_acceptance_slots(
 slot integer primary key check(slot in (1,2)),
 reservation_id uuid not null unique default gen_random_uuid(),
 user_id uuid unique references auth.users(id),
 dispatch_approved boolean not null default false,
 check(not dispatch_approved or user_id is not null)
);
insert into public.studio_video_isolated_acceptance_slots(slot) values(1),(2);
alter table public.studio_video_isolated_acceptance_slots enable row level security;
revoke all on public.studio_video_isolated_acceptance_slots from public,anon,authenticated,service_role;
grant select on public.studio_video_isolated_acceptance_slots to service_role;
grant update(user_id) on public.studio_video_isolated_acceptance_slots to service_role;
