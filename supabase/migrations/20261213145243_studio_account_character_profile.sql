create table public.studio_character_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 name text not null check (length(btrim(name)) between 1 and 80 and name=btrim(name)),
 image_id uuid not null references public.studio_assets(id) on delete cascade,
 audio_id uuid not null references public.studio_assets(id) on delete cascade,
 updated_at timestamptz not null default now(),
 check (image_id<>audio_id)
);
alter table public.studio_character_profiles enable row level security;
revoke all on table public.studio_character_profiles from public, anon, authenticated;
grant select, insert, update, delete on table public.studio_character_profiles to service_role;
create index studio_character_profiles_image_idx on public.studio_character_profiles(image_id);
create index studio_character_profiles_audio_idx on public.studio_character_profiles(audio_id);
