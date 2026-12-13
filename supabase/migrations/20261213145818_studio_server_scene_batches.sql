create table public.studio_server_scene_batches (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 scenes jsonb not null check (jsonb_typeof(scenes)='array' and jsonb_array_length(scenes) between 1 and 30),
 cap_credits integer not null check (cap_credits between 200 and 36000),
 next_index integer not null default 0 check (next_index between 0 and 30),
 state text not null default 'queued' check (state in ('queued','dispatching','waiting','completed','stopped','review')),
 reason text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (next_index<=jsonb_array_length(scenes))
);
create unique index studio_server_scene_batches_active on public.studio_server_scene_batches(user_id) where state in ('queued','dispatching','waiting','review');
create index studio_server_scene_batches_queue on public.studio_server_scene_batches(updated_at) where state in ('queued','dispatching','waiting');
alter table public.studio_server_scene_batches enable row level security;
revoke all on table public.studio_server_scene_batches from public, anon, authenticated;
grant select, insert, update, delete on table public.studio_server_scene_batches to service_role;
