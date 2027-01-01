begin;
-- A single explicitly approved, bounded release. No inference, credit or payment calls.
create schema if not exists crelavo_runway_release_private;
revoke all on schema crelavo_runway_release_private from public,anon,authenticated,service_role;
create table if not exists crelavo_runway_release_private.activation_log(
 singleton boolean primary key check(singleton),task_id uuid not null,receipt_hash text not null check(receipt_hash~'^[a-f0-9]{64}$'),
 activated_at timestamptz not null default now(),credits integer not null check(credits=1200),daily_micro_usd integer not null check(daily_micro_usd=1200000)
);
revoke all on crelavo_runway_release_private.activation_log from public,anon,authenticated,service_role;
create or replace function crelavo_runway_release_private.activate_verified_pilot()
returns trigger language plpgsql security definer set search_path='' as $$
declare e jsonb;changed integer;
begin
 if tg_table_schema<>'public' or tg_table_name<>'studio_runway_tagged_acceptance' or tg_op<>'UPDATE' then return new;end if;
 e:=new.evidence;
 if new.singleton is distinct from true or old.state is distinct from 'artifact_validated' or new.state is distinct from 'artifact_validated'
 or old.evidence->>'billing_state' is distinct from 'receipt_pending' or e->>'billing_state' is distinct from 'verified'
 or new.request_id is distinct from 'c0bd4b7d-b1f6-4c21-9353-528ef1677dab'::uuid
 or old.request_id is distinct from new.request_id or new.cap_micro_usd is distinct from 600000
 or new.completed_at is null or new.claimed_at is null or new.completed_at<new.claimed_at
 or now()>new.claimed_at+interval '24 hours'
 or e->>'request_id' is distinct from new.request_id::text
 or e->>'tag' is distinct from 'crelavo-job:eda61530-5d38-4d65-aed9-1e21d38fa525'
 or e->>'model' is distinct from 'gen4.5' or e->>'geometry_state' is distinct from 'verified_1280x720_5s'
 or e->'signed_delivery' is distinct from 'true'::jsonb or e->'actual_micro_usd' is distinct from '600000'::jsonb
 or e->>'sha256' is distinct from 'e9d580f80ff8ae86df2718455418422e350091a9092319b55f942a4c65a33e3f'
 or e->>'bytes' is distinct from '1151954'
 or coalesce(e->>'receipt_hash','')!~'^[a-f0-9]{64}$'
 or e->>'private_path' is distinct from 'acceptance/runway-tagged-gen45/c0bd4b7d-b1f6-4c21-9353-528ef1677dab/e9d580f80ff8ae86df2718455418422e350091a9092319b55f942a4c65a33e3f.mp4' then return new;end if;
 if not exists(select 1 from storage.objects o join storage.buckets b on b.id=o.bucket_id and not b.public where o.bucket_id='studio-video-live-private' and o.name=e->>'private_path' and o.metadata->>'size'='1151954' and o.metadata->>'mimetype'='video/mp4') then return new;end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-runway-customer-v1',0));
 if exists(select 1 from crelavo_runway_release_private.activation_log) or exists(select 1 from public.studio_runway_customer_jobs) then return new;end if;
 update public.studio_runway_customer_policy set enabled=true where singleton and not enabled and credits=1200 and cap_micro_usd=600000 and daily_micro_usd=1200000;
 get diagnostics changed=row_count;
 if changed=1 then insert into crelavo_runway_release_private.activation_log(singleton,task_id,receipt_hash,credits,daily_micro_usd) values(true,new.request_id,e->>'receipt_hash',1200,1200000);end if;
 return new;
end $$;
revoke all on function crelavo_runway_release_private.activate_verified_pilot() from public,anon,authenticated,service_role;
drop trigger if exists runway_verified_pilot_release on public.studio_runway_tagged_acceptance;
create trigger runway_verified_pilot_release after update of evidence on public.studio_runway_tagged_acceptance for each row execute function crelavo_runway_release_private.activate_verified_pilot();
commit;