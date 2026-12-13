create function public.studio_influencer_delete_draft(p_user uuid,p_id uuid) returns boolean language plpgsql set search_path='' as $fn$
declare d public.studio_influencer_training_drafts%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-influencer-paid-v1',0));
 select * into d from public.studio_influencer_training_drafts where id=p_id and user_id=p_user for update;
 if not found then return false; end if;
 if d.state='deleted' then return true; end if;
 if d.state not in ('prepared','review') or exists(select 1 from public.studio_influencer_jobs where draft_id=p_id and state<>'cancelled') then return false; end if;
 update public.studio_influencer_training_drafts set state='deleted',reference_proofs=null,archive_path=null,archive_sha=null,archive_bytes=null,updated_at=now() where id=p_id;
 return true;
end;
$fn$;
revoke all on function public.studio_influencer_delete_draft(uuid,uuid) from public,anon,authenticated;
grant execute on function public.studio_influencer_delete_draft(uuid,uuid) to service_role;
