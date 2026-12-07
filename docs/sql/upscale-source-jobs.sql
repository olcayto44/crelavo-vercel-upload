begin;
create table public.studio_upscale_source_release (singleton boolean primary key default true check(singleton), enabled boolean not null default false);
insert into public.studio_upscale_source_release values(true,false);
create table public.studio_upscale_source_jobs (
 id uuid primary key default gen_random_uuid(), user_id uuid not null, project_id uuid not null, asset_id uuid not null, object_path text not null, bytes bigint not null check(bytes between 32 and 50000000),
 state text not null default 'queued' check(state in ('queued','claimed','verified','rejected')), created_at timestamptz not null default now(), claimed_at timestamptz, finished_at timestamptz, claim_token uuid
);
alter table public.studio_upscale_source_release enable row level security;
alter table public.studio_upscale_source_jobs enable row level security;
revoke all on public.studio_upscale_source_release,public.studio_upscale_source_jobs from public,anon,authenticated,service_role;
grant select on public.studio_upscale_source_release,public.studio_upscale_source_jobs to service_role;
create index studio_upscale_source_jobs_queue_idx on public.studio_upscale_source_jobs(state,created_at);
create function public.studio_upscale_source_request(p_user uuid,p_project uuid,p_asset uuid) returns jsonb language plpgsql security definer set search_path='' as $f$
declare a public.studio_assets%rowtype; j public.studio_upscale_source_jobs%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('upscale-source-queue-v1',0));
 if not exists(select 1 from public.studio_upscale_source_release where singleton and enabled) then return jsonb_build_object('state','closed');end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then return jsonb_build_object('state','denied');end if;
 select x.* into a from public.studio_assets x join public.studio_projects p on p.id=x.project_id and p.user_id=x.user_id where x.id=p_asset and x.user_id=p_user and p.id=p_project and p.category in ('video_tools','video_clipping') and p.status<>'archived' and x.kind='video' and x.bucket_id='studio-private' and x.content_type='video/mp4' and x.byte_size between 32 and 50000000 and x.object_path ~ ('^'||p_user::text||'/'||p_project::text||'/[0-9a-fA-F-]{36}[.]mp4$');
 if not found then return jsonb_build_object('state','denied');end if;
 select * into j from public.studio_upscale_source_jobs where user_id=p_user and asset_id=p_asset and project_id=p_project and created_at>now()-interval '24 hours' order by created_at desc limit 1;
 if found then return jsonb_build_object('state',j.state,'id',j.id);end if;
 if exists(select 1 from public.studio_upscale_source_jobs where user_id=p_user and created_at>now()-interval '24 hours') or (select count(*) from public.studio_upscale_source_jobs where created_at>now()-interval '24 hours')>=12 then return jsonb_build_object('state','limit');end if;
 insert into public.studio_upscale_source_jobs(user_id,project_id,asset_id,object_path,bytes) values(p_user,p_project,p_asset,a.object_path,a.byte_size) returning * into j;
 return jsonb_build_object('state',j.state,'id',j.id);
end $f$;
create function public.studio_upscale_source_claim() returns jsonb language plpgsql security definer set search_path='' as $f$
declare j public.studio_upscale_source_jobs%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('upscale-source-queue-v1',0));
 if not exists(select 1 from public.studio_upscale_source_release where singleton and enabled) then return jsonb_build_object('state','closed');end if;
 update public.studio_upscale_source_jobs set state='rejected',finished_at=now(),claim_token=null where state='claimed' and claimed_at<now()-interval '15 minutes';
 update public.studio_upscale_source_jobs set state='rejected',finished_at=now() where state='queued' and created_at<now()-interval '24 hours';
 if exists(select 1 from public.studio_upscale_source_jobs where state='claimed') then return jsonb_build_object('state','idle');end if;
 select * into j from public.studio_upscale_source_jobs where state='queued' order by created_at,id limit 1 for update;
 if not found then return jsonb_build_object('state','idle');end if;
 update public.studio_upscale_source_jobs set state='claimed',claimed_at=now(),claim_token=gen_random_uuid() where id=j.id returning * into j;
 return jsonb_build_object('state','claimed','id',j.id,'owner',j.user_id,'project',j.project_id,'asset',j.asset_id,'token',j.claim_token);
end $f$;
create function public.studio_upscale_source_finish(p_id uuid,p_token uuid,p_proof jsonb) returns boolean language plpgsql security definer set search_path='' as $f$
declare j public.studio_upscale_source_jobs%rowtype; a public.studio_assets%rowtype; w integer; h integer; duration integer;
begin
 select * into j from public.studio_upscale_source_jobs where id=p_id and state='claimed' and claim_token=p_token and claimed_at>now()-interval '15 minutes' for update;
 if not found then return false;end if;
 if p_proof is null then update public.studio_upscale_source_jobs set state='rejected',finished_at=now(),claim_token=null where id=j.id;return true;end if;
 if not exists(select 1 from public.studio_upscale_source_release where singleton and enabled) then return false;end if;
 select x.* into a from public.studio_assets x join public.studio_projects p on p.id=x.project_id and p.user_id=x.user_id where x.id=j.asset_id and x.user_id=j.user_id and x.project_id=j.project_id and x.object_path=j.object_path and x.byte_size=j.bytes and x.kind='video' and x.bucket_id='studio-private' and x.content_type='video/mp4' and p.category in ('video_tools','video_clipping') and p.status<>'archived';
 if not found then return false;end if;
 if p_proof->>'asset_id' is distinct from j.asset_id::text or p_proof->>'user_id' is distinct from j.user_id::text or p_proof->>'project_id' is distinct from j.project_id::text or p_proof->>'mime' is distinct from 'video/mp4' or p_proof->>'proof_version' is distinct from '1' or coalesce(p_proof->>'sha256','') !~ '^[a-f0-9]{64}$' or p_proof->>'bytes' is distinct from j.bytes::text or coalesce(p_proof->>'duration_ms','') !~ '^[0-9]{1,5}$' or coalesce(p_proof->>'width','') !~ '^[0-9]{1,4}$' or coalesce(p_proof->>'height','') !~ '^[0-9]{1,4}$' then return false;end if;
 w:=(p_proof->>'width')::integer;h:=(p_proof->>'height')::integer;duration:=(p_proof->>'duration_ms')::integer;
 if w<1 or h<1 or w>3840 or h>3840 or w*h>8294400 or duration<1 or duration>5000 then return false;end if;
 insert into public.studio_video_edit_proofs(asset_id,project_id,user_id,sha256,duration_ms,width,height,bytes,mime,proof_version) values(j.asset_id,j.project_id,j.user_id,p_proof->>'sha256',duration,w,h,j.bytes,'video/mp4',1)
 on conflict(asset_id) do update set sha256=excluded.sha256,duration_ms=excluded.duration_ms,width=excluded.width,height=excluded.height,bytes=excluded.bytes,verified_at=now() where studio_video_edit_proofs.user_id=excluded.user_id and studio_video_edit_proofs.project_id=excluded.project_id;
 if not found then return false;end if;
 update public.studio_upscale_source_jobs set state='verified',finished_at=now(),claim_token=null where id=j.id;
 return true;
end $f$;
revoke all on function public.studio_upscale_source_request(uuid,uuid,uuid),public.studio_upscale_source_claim(),public.studio_upscale_source_finish(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_upscale_source_request(uuid,uuid,uuid),public.studio_upscale_source_claim(),public.studio_upscale_source_finish(uuid,uuid,jsonb) to service_role;
commit;
