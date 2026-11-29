-- Synthetic receipts only; isolated rollback test. Never run in production.
begin;
do $$
declare u uuid; c uuid; f uuid; j uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); fid uuid:=gen_random_uuid(); prof jsonb; d jsonb; s jsonb; h text:=repeat('7',64); token uuid; lease uuid; r jsonb; w public.credit_balances%rowtype; n bigint; proof jsonb; digest text; i int; sc text; frame jsonb; film jsonb;
begin
 select user_id into u from public.central_poyo_runs where state='ready' limit 1;
 select * into w from public.credit_balances where user_id=u for update;
 if w.balance-w.reserved<388 then raise exception 'fixture_wallet_unavailable';end if;
 select count(*) into n from public.credit_events where user_id=u;
 c:=public.studio_library_template_create(u,'short_film',null,null);
 select jsonb_agg(jsonb_build_object('id',item_id,'version',version) order by ordinal) into prof from public.studio_library_collection_items where collection_id=c;
 d:=jsonb_build_object('title','Synthetic settlement','aspect','16:9','generateAudio',true,'budgetMicroUSD',640000,'scenes',jsonb_build_array(jsonb_build_object('id',a,'title','First','duration',4,'continuePrevious',false),jsonb_build_object('id',b,'title','Second','duration',4,'continuePrevious',true)));
 s:=jsonb_build_array(jsonb_build_object('id',a,'title','First','ordinal',0,'duration',4,'hash',repeat('b',64),'dependsOn',null),jsonb_build_object('id',b,'title','Second','ordinal',1,'duration',4,'hash',repeat('c',64),'dependsOn',a));
 f:=public.studio_storyboard_save(u,c,h,d,prof,s);
 perform public.central_storyboard_create(u,f,j,h);
 for i in 0..1 loop
  sc:=repeat(case when i=0 then 'b' else 'c' end,64);digest:=repeat(case when i=0 then 'd' else 'e' end,64);
  r:=public.central_storyboard_claim(u,j,h); if r->>'claimed'<>'true' or (r->>'ordinal')::int<>i then raise exception 'claim_failed';end if;token:=(r->>'token')::uuid;
  if not public.central_storyboard_authorize(u,j,i,token,sc) then raise exception 'authorization_failed';end if;
  perform public.central_storyboard_record_task(u,j,i,token,'synthetic_'||replace(j::text,'-','')||'_'||i);
  r:=public.central_storyboard_poll_claim(u,j);lease:=(r->>'lease')::uuid;
  proof:=jsonb_build_object('status','decoded_mp4','sha256',digest,'byteLength',100,'durationSeconds',4,'width',1920,'height',1080,'audioVerified',true,'providerCredits',64,'path',u::text||'/'||j::text||'/'||i||'/'||digest||'.mp4');
  if i=0 then frame:=jsonb_build_object('id',fid,'sha256',repeat('a',64),'sourceVideoHash',digest,'bytes',100,'width',1920,'height',1080,'path',u::text||'/'||fid::text||'/original');proof:=proof||jsonb_build_object('frame',frame);end if;
  begin perform public.central_storyboard_poll_finish(u,j,i,lease,'ready',jsonb_set(proof,'{providerCredits}','63'));raise exception 'bad_receipt_accepted';exception when others then if sqlerrm<>'storyboard_receipt_invalid' then raise;end if;end;
  r:=public.central_storyboard_poll_finish(u,j,i,lease,'ready',proof);
  if r->>'state'<>(case when i=0 then 'queued' else 'ready' end) then raise exception 'settlement_state';end if;
  if (select balance from public.credit_balances where user_id=u)<>w.balance-(i+1)*194 or (select reserved from public.credit_balances where user_id=u)<>w.reserved then raise exception 'wallet_settlement';end if;
  r:=public.central_storyboard_poll_finish(u,j,i,lease,'ready',proof);
  if r->>'idempotent'<>'true' or (select count(*) from public.credit_events where user_id=u)<>n+i+1 then raise exception 'double_debit';end if;
 end loop;
 if not exists(select 1 from public.model_media_assets where id=fid and model_id='storyboard-derived' and user_id=u) then raise exception 'frame_missing';end if;
 if exists(select 1 from public.studio_library_permissions where media_id=fid) then raise exception 'frame_general_permission';end if;
 film:=jsonb_build_object('status','decoded_mp4','sha256',repeat('f',64),'byteLength',200,'durationSeconds',8,'width',1920,'height',1080,'audioVerified',true,'sceneCount',2,'sceneHashes',jsonb_build_array(repeat('d',64),repeat('e',64)),'path',u::text||'/'||j::text||'/99/'||repeat('f',64)||'.mp4');
 begin perform public.central_storyboard_film_finish(u,j,jsonb_set(film,'{sceneHashes}','[]'));raise exception 'wrong_scene_hash_accepted';exception when others then if sqlerrm<>'storyboard_film_proof' then raise;end if;end;
 r:=public.central_storyboard_film_finish(u,j,film);if r->>'state'<>'ready' then raise exception 'film_save';end if;
 r:=public.central_storyboard_film_finish(u,j,film);if r->>'idempotent'<>'true' then raise exception 'duplicate_film';end if;
 if (select count(*) from public.credit_events where user_id=u)<>n+2 then raise exception 'film_extra_charge';end if;
end $$;rollback;