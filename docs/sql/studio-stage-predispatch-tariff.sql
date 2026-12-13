begin;
-- Service RPCs can check ownership without granting auth.users table access.
-- The authenticated request / worker must verify email with the Auth Admin API.
create or replace function public.studio_stage_approved_tariff(p_version text,p_operation text,p_input jsonb,p_credits integer)
returns boolean language sql stable security invoker set search_path='' as $f$
 select exists(
  select 1 from public.studio_stage_cost_tariffs t
  where t.version=p_version and t.operation=p_operation and t.credits=p_credits and t.max_micro_usd>0
  and t.provider=case when p_operation='image_generate' then coalesce(p_input->>'imageProvider','minimax') when p_operation='image_edit' then 'stability' end
  and t.model=case when p_operation='image_generate' then case coalesce(p_input->>'imageProvider','minimax') when 'minimax' then 'image-01' when 'stability' then 'core' end
   when p_operation='image_edit' then case p_input->>'operation' when 'remove_background' then 'edit/remove-background' when 'erase_object' then 'edit/erase' when 'inpaint' then 'edit/inpaint' when 'outpaint' then 'edit/outpaint' when 'replace_object' then 'edit/search-and-replace' when 'replace_background' then 'edit/search-and-replace' when 'upscale' then 'upscale/fast' when 'product_reference' then 'control/structure' end end
 );
$f$;
revoke all on function public.studio_stage_approved_tariff(text,text,jsonb,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_stage_approved_tariff(text,text,jsonb,integer) to service_role;
CREATE OR REPLACE FUNCTION public.studio_stage_create(p_user uuid, p_job uuid, p_category text, p_title text, p_hash text, p_tariff text, p_steps jsonb, p_auto boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare j studio_stage_jobs%rowtype; item jsonb; total integer:=0; i integer:=0;
begin
 if p_user is null or p_job is null or p_category !~ '^[a-z_]{1,50}$' or p_hash !~ '^[a-f0-9]{64}$' or length(p_tariff)>64 or p_auto is null or jsonb_typeof(p_steps)<>'array' or jsonb_array_length(p_steps) not between 1 and 100 or octet_length(p_steps::text)>200000 then raise exception 'stage_plan_invalid';end if;
 if not exists(select 1 from public.profiles where id=p_user) or p_category not in ('image','visual_clone','brand_kit','virtual_model_studio') then raise exception 'stage_owner_or_category_unverified';end if;
 -- Require an actual model-specific approved tariff before storing a paid plan.
 for item in select value from jsonb_array_elements(p_steps) loop
  if jsonb_typeof(item->'input')<>'object' or item->>'operation' !~ '^[a-z_]{1,60}$' or (item->>'credits')::int not between 1 and 100000 then raise exception 'stage_step_invalid';end if;
  if not public.studio_stage_approved_tariff(p_tariff,item->>'operation',item->'input',(item->>'credits')::int) then raise exception 'stage_tariff_unverified';end if;
  total:=total+(item->>'credits')::int;
 end loop;
 insert into studio_stage_jobs(id,user_id,category,title,plan_hash,tariff_version,total_credits,auto_resume)
 values(p_job,p_user,p_category,p_title,p_hash,p_tariff,total,p_auto) on conflict(id) do nothing;
 select * into j from studio_stage_jobs where id=p_job for update;
 if j.user_id<>p_user or j.plan_hash<>p_hash or j.category<>p_category or j.total_credits<>total or j.tariff_version<>p_tariff then raise exception 'stage_job_conflict';end if;
 if exists(select 1 from studio_stage_steps where job_id=p_job) then return jsonb_build_object('id',j.id,'state',j.state,'idempotent',true);end if;
 for item in select value from jsonb_array_elements(p_steps) loop
  insert into studio_stage_steps(job_id,ordinal,operation,input,credits) values(p_job,i,item->>'operation',item->'input',(item->>'credits')::int);
  i:=i+1;
 end loop;
 return jsonb_build_object('id',j.id,'state',j.state);
end $function$;
CREATE OR REPLACE FUNCTION public.studio_stage_claim(p_user uuid, p_job uuid, p_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare j studio_stage_jobs%rowtype;s studio_stage_steps%rowtype;w credit_balances%rowtype;available integer;token uuid:=gen_random_uuid();period jsonb;
begin
 select * into j from studio_stage_jobs where id=p_job and user_id=p_user for update;
 if not found or j.plan_hash is distinct from p_hash then raise exception 'stage_job_not_found';end if;
 if j.state not in ('queued','paused_credits') then return jsonb_build_object('state',j.state,'claimed',false);end if;
 select * into s from studio_stage_steps where job_id=p_job and state='pending' order by ordinal limit 1 for update;
 if not found then raise exception 'stage_pending_step_missing';end if;
 if not exists(select 1 from public.profiles where id=p_user) or j.category not in ('image','visual_clone','brand_kit','virtual_model_studio') or not public.studio_stage_approved_tariff(j.tariff_version,s.operation,s.input,s.credits) then return jsonb_build_object('state',j.state,'claimed',false,'code','stage_tariff_or_owner_unverified');end if;
 select * into w from credit_balances where user_id=p_user for update;
 available:=case when found then greatest(0,w.balance-w.reserved) else 0 end;
 if available<s.credits then
  update studio_stage_jobs set state='paused_credits',updated_at=now() where id=p_job;
  return jsonb_build_object('state','paused_credits','claimed',false,'available',available,'required',s.credits,'shortfall',s.credits-available,'remaining',j.total_credits-j.spent_credits);
 end if;
 if w.balance is null or w.reserved is null or w.balance<w.reserved or w.reserved<0 or w.rolled_over_credits is null or w.current_subscription_credits is null or w.bonus_credits is null or w.topup_credits is null or least(w.rolled_over_credits,w.current_subscription_credits,w.bonus_credits,w.topup_credits)<0 or w.balance<>w.rolled_over_credits+w.current_subscription_credits+w.bonus_credits+w.topup_credits or (w.billing_cycle_ends_at is not null and w.billing_cycle_ends_at<=now() and w.rolled_over_credits+w.current_subscription_credits>0) or (w.topup_expires_at is not null and w.topup_expires_at<=now() and w.topup_credits>0) then
  update studio_stage_jobs set state='reconcile_required',updated_at=now() where id=p_job;
  return jsonb_build_object('state','reconcile_required','claimed',false,'code','wallet_bucket_mismatch');
 end if;
 period:=jsonb_build_object('billing',w.billing_cycle_ends_at,'topup',w.topup_expires_at,'rollover',w.last_rollover_at);
 update credit_balances set reserved=reserved+s.credits,updated_at=now() where user_id=p_user;
 update studio_stage_steps set state='claimed',claim_token=token,credit_period=period,claimed_at=now() where job_id=p_job and ordinal=s.ordinal;
 update studio_stage_jobs set state='running',updated_at=now() where id=p_job;
 return jsonb_build_object('state','running','claimed',true,'ordinal',s.ordinal,'token',token,'operation',s.operation,'input',s.input,'credits',s.credits,'available',available-s.credits);
end $function$;
revoke all on function public.studio_stage_create(uuid,uuid,text,text,text,text,jsonb,boolean),public.studio_stage_claim(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_stage_create(uuid,uuid,text,text,text,text,jsonb,boolean),public.studio_stage_claim(uuid,uuid,text) to service_role;
commit;
