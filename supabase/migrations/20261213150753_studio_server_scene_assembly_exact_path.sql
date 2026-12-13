alter table public.studio_server_scene_batches
 add constraint studio_server_scene_assembly_exact_path check (
 assembly_state<>'ready' or (assembly_width is not null and assembly_height is not null and assembly_path=user_id::text||'/'||id::text||'/'||assembly_sha||'.mp4')
 );
