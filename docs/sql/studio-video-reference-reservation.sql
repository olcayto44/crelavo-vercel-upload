-- Test-only atomic customer-approved reference hold. Never converts an existing text reservation.
create function public.studio_video_reserve_reference(p_user uuid,p_id uuid,p_quote text,p_tariff text,p_pack text,p_duration int,p_aspect text,p_prompt text,p_plan text,p_request text,p_refs jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_video_test_reservations%rowtype;b public.studio_video_reference_bindings%rowtype;result jsonb;
begin
 if p_user is null or p_id is null or p_quote is null or p_plan is null or p_request is null or p_refs is null then raise exception 'reference_binding_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-video-test:'||p_user::text,0));
 select * into r from public.studio_video_test_reservations where id=p_id for update;
 if found then
  select * into b from public.studio_video_reference_bindings where reservation_id=p_id;
  if not found or (r.user_id,r.quote_hash,r.tariff_version,r.pack_id,r.duration,r.aspect,r.prompt,b.user_id,b.quote_hash,b.plan_hash,b.request_hash,b.refs) is distinct from (p_user,p_quote,p_tariff,p_pack,p_duration,p_aspect,p_prompt,p_user,p_quote,p_plan,p_request,p_refs) then raise exception 'reference_binding_conflict';end if;
  return jsonb_build_object('id',r.id,'state',r.state,'credits',r.credits,'idempotent',true,'referenceBound',true);
 end if;
 result:=public.studio_video_test_reserve(p_user,p_id,p_quote,p_tariff,p_pack,p_duration,p_aspect,p_prompt);
 if result->>'state'='insufficient' then return result;end if;
 if result->>'state'<>'reserved' or public.studio_video_bind_reference(p_user,p_id,p_quote,p_plan,p_request,p_refs) is distinct from true then raise exception 'reference_binding_unconfirmed';end if;
 return result||jsonb_build_object('referenceBound',true);
end $$;
revoke all on function public.studio_video_reserve_reference(uuid,uuid,text,text,text,int,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.studio_video_reserve_reference(uuid,uuid,text,text,text,int,text,text,text,text,jsonb) to service_role;
