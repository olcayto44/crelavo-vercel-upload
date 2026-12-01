
-- Business campaign review journal. No external account mutation or paid API calls.
create table public.business_campaign_drafts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 workspace_id uuid not null,
 title text not null check(length(btrim(title)) between 1 and 160),
 channel text not null check(channel in ('Instagram','TikTok','YouTube','Facebook','Pinterest','Google Ads','Trendyol','Amazon','Shopify','WooCommerce','Website')),
 caption text not null check(length(btrim(caption)) between 1 and 4000),
 format text not null check(format in ('9:16','16:9','1:1','4:5','image')),
 product_ref text not null default '' check(length(product_ref)<=200),
 revision integer not null default 1 check(revision>=1),
 state text not null default 'draft' check(state in ('draft','content_approved','archived')),
 approved_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(workspace_id,user_id) references public.business_brand_workspaces(id,user_id),
 check((state='content_approved')=(approved_at is not null))
);
create index business_campaign_owner_idx on public.business_campaign_drafts(user_id,updated_at desc);
alter table public.business_campaign_drafts enable row level security;
revoke all on public.business_campaign_drafts from public,anon,authenticated;
grant select,insert,update on public.business_campaign_drafts to service_role;
create function public.business_save_campaign(p_user uuid,p_workspace uuid,p_id uuid,p_revision integer,p_title text,p_channel text,p_caption text,p_format text,p_product text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare result uuid;
begin
 if p_user is null or p_workspace is null or p_title is null or p_channel is null or p_caption is null or p_format is null or p_product is null then raise exception 'invalid_campaign';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 if (select count(*) from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'creative_term_inactive';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=p_workspace and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 if p_id is null then
 if (select count(*) from public.business_campaign_drafts where user_id=p_user and state<>'archived')>=100 then raise exception 'campaign_limit';end if;
 insert into public.business_campaign_drafts(user_id,workspace_id,title,channel,caption,format,product_ref) values(p_user,p_workspace,btrim(p_title),p_channel,btrim(p_caption),p_format,p_product) returning id into result;
 else
 update public.business_campaign_drafts set title=btrim(p_title),channel=p_channel,caption=btrim(p_caption),format=p_format,product_ref=p_product,revision=revision+1,state='draft',approved_at=null,updated_at=now() where id=p_id and user_id=p_user and workspace_id=p_workspace and revision=p_revision and state<>'archived' returning id into result;
 if not found then raise exception 'campaign_revision_conflict';end if;
 end if;
 return result;
end $$;
create function public.business_review_campaign(p_user uuid,p_id uuid,p_revision integer,p_action text)
returns text language plpgsql security invoker set search_path='' as $$
declare c public.business_campaign_drafts%rowtype;
begin
 if p_action is null or p_action not in ('approve_content','archive') then raise exception 'invalid_campaign_action';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,0));
 select * into c from public.business_campaign_drafts where id=p_id and user_id=p_user and revision=p_revision for update;
 if not found or c.state='archived' then raise exception 'campaign_revision_conflict';end if;
 if p_action='archive' then
 update public.business_campaign_drafts set state='archived',approved_at=null,revision=revision+1,updated_at=now() where id=c.id;
 return 'archived';
 end if;
 if (select count(*) from public.business_creative_terms where user_id=p_user and status='active' and starts_at<=now() and ends_at>now())<>1 then raise exception 'creative_term_inactive';end if;
 if not exists(select 1 from public.business_brand_workspaces where id=c.workspace_id and user_id=p_user and archived_at is null) then raise exception 'brand_not_found';end if;
 if c.state='content_approved' then return c.state;end if;
 update public.business_campaign_drafts set state='content_approved',approved_at=now(),updated_at=now() where id=c.id;
 return 'content_approved';
end $$;
revoke all on function public.business_save_campaign(uuid,uuid,uuid,integer,text,text,text,text,text),public.business_review_campaign(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.business_save_campaign(uuid,uuid,uuid,integer,text,text,text,text,text),public.business_review_campaign(uuid,uuid,integer,text) to service_role;
