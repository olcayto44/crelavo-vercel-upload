alter table public.studio_server_scene_batches
 add column assembly_state text not null default 'not_requested' check (assembly_state in ('not_requested','queued','rendering','ready','review')),
 add column assembly_updated_at timestamptz not null default now(),
 add column assembly_path text,
 add column assembly_sha text,
 add column assembly_bytes bigint,
 add column assembly_seconds integer,
 add column assembly_width integer,
 add column assembly_height integer,
 add constraint studio_server_scene_assembly_proof check (
 (assembly_state='ready' and state='completed' and assembly_path is not null and assembly_sha is not null and assembly_sha ~ '^[a-f0-9]{64}$' and assembly_bytes is not null and assembly_bytes between 1024 and 52428800 and assembly_seconds is not null and assembly_seconds between 4 and 150 and (assembly_width,assembly_height) in ((1280,720),(720,1280),(720,720)))
 or (assembly_state<>'ready' and assembly_path is null and assembly_sha is null and assembly_bytes is null and assembly_seconds is null and assembly_width is null and assembly_height is null)
 );
create index studio_server_scene_assembly_queue on public.studio_server_scene_batches(assembly_updated_at) where state='completed' and assembly_state in ('queued','rendering');
