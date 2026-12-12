-- Owner-scoped planning history only; never evidence of production approval or billing.
begin;
create table if not exists public.studio_category_chat_threads(
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category ~ '^[a-z][a-z0-9_]{0,63}$' and category <> 'website'),
 title text not null check(length(title) between 1 and 120),
 version integer not null default 1 check(version >= 1),
 messages jsonb not null check(jsonb_typeof(messages)='array' and jsonb_array_length(messages)<=24 and octet_length(messages::text)<=100000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists studio_category_chat_threads_owner_idx on public.studio_category_chat_threads(user_id,category,updated_at desc);
alter table public.studio_category_chat_threads enable row level security;
revoke all on public.studio_category_chat_threads from public,anon,authenticated,service_role;
grant select,insert,update on public.studio_category_chat_threads to service_role;
commit;
