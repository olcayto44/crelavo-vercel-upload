-- Preparation queue, never consumed by the existing paid worker.
create table public.studio_storyboard_queue_preflight(
 storyboard_id uuid primary key,user_id uuid not null,
 plan_hash text not null check(plan_hash ~ '^[a-f0-9]{64}$'),
 tariff_unit_micro_usd integer not null check(tariff_unit_micro_usd>0),
 total_candidate_credits integer not null check(total_candidate_credits>0),
 next_candidate_credits integer not null check(next_candidate_credits>0),
 available_credits integer not null check(available_credits>=0),
 state text not null check(state in ('paused_credits','awaiting_approval','permission_review')),
 updated_at timestamptz not null default now(),
 foreign key(storyboard_id,user_id) references public.studio_storyboards(id,user_id) on delete cascade
);
alter table public.studio_storyboard_queue_preflight enable row level security;
revoke all on public.studio_storyboard_queue_preflight from public,anon,authenticated;
grant select,insert,update on public.studio_storyboard_queue_preflight to service_role;
create function public.studio_storyboard_queue_check(p_user uuid,p_storyboard uuid,p_hash text,p_unit integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare f public.studio_storyboards%rowtype; w public.credit_balances%rowtype; total int; next_cost int; available int; st text; pinned jsonb;
begin
 if p_unit is null or p_unit not between 100 and 1000000 then raise exception 'candidate_tariff_unavailable';end if;
 select * into f from public.studio_storyboards where id=p_storyboard and user_id=p_user for update;
 if not found or f.plan_hash is distinct from p_hash then raise exception 'storyboard_not_found';end if;
 select jsonb_agg(jsonb_build_object('id',item_id,'version',version) order by ordinal) into pinned from public.studio_library_collection_items where collection_id=f.collection_id and user_id=p_user;
 if pinned is distinct from f.profile_versions then raise exception 'storyboard_profiles_changed';end if;
 select sum(ceil(duration_seconds*160000::numeric/p_unit))::int,max(ceil(duration_seconds*160000::numeric/p_unit)) filter(where ordinal=0)::int into total,next_cost from public.studio_storyboard_scenes where storyboard_id=f.id and user_id=p_user;
 if total is null or next_cost is null then raise exception 'storyboard_scenes_missing';end if;
 select * into w from public.credit_balances where user_id=p_user;
 if not found or w.balance<w.reserved or w.reserved<0 then raise exception 'credit_policy_unavailable';end if;
 available:=w.balance-w.reserved;
 st:=case when available<next_cost then 'paused_credits' else 'awaiting_approval' end;
 if exists(select 1 from public.studio_library_collection_items ci join public.studio_library_items i on i.id=ci.item_id and i.user_id=ci.user_id where ci.collection_id=f.collection_id and ci.user_id=p_user and i.archived_at is not null) or exists(select 1 from public.studio_library_collection_items ci join public.studio_library_media_links ml on ml.item_id=ci.item_id and ml.version=ci.version and ml.user_id=ci.user_id left join public.studio_library_permissions p on p.media_id=ml.media_id and p.user_id=ci.user_id left join public.model_media_assets m on m.id=ml.media_id and m.user_id=ci.user_id where ci.collection_id=f.collection_id and ci.user_id=p_user and (p.status is distinct from 'verified' or m.state is distinct from 'verified' or (p.identity_kind<>'original_or_licensed' and ((m.kind='image' and not p.face_allowed) or (m.kind='audio' and not p.voice_allowed) or (m.kind='video' and (not p.face_allowed or not p.voice_allowed)))))) then st:='permission_review';end if;
 insert into public.studio_storyboard_queue_preflight(storyboard_id,user_id,plan_hash,tariff_unit_micro_usd,total_candidate_credits,next_candidate_credits,available_credits,state) values(f.id,p_user,p_hash,p_unit,total,next_cost,available,st)
 on conflict(storyboard_id) do update set tariff_unit_micro_usd=excluded.tariff_unit_micro_usd,total_candidate_credits=excluded.total_candidate_credits,next_candidate_credits=excluded.next_candidate_credits,available_credits=excluded.available_credits,state=excluded.state,updated_at=now();
 return jsonb_build_object('state',st,'availableCredits',available,'nextCandidateCredits',next_cost,'totalCandidateCredits',total,'shortfall',greatest(0,next_cost-available),'projectShortfall',greatest(0,total-available),'dispatchEnabled',false,'tariffApproved',false);
end $$;
revoke all on function public.studio_storyboard_queue_check(uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.studio_storyboard_queue_check(uuid,uuid,text,integer) to service_role;