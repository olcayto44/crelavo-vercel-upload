-- Manual, owner-reviewed ZIP delivery. No AI provider, no public storage access.
alter table public.business_service_orders add column delivery_path text unique,
 add column delivery_bytes bigint check(delivery_bytes between 1 and 52428800),
 add column delivered_at timestamptz,
 add constraint service_delivery_fields check((delivery_path is null and delivery_bytes is null and delivered_at is null) or (delivery_path is not null and delivery_bytes is not null and delivered_at is not null)),
 add constraint service_delivery_state check(state not in ('delivered','revision_requested') or delivery_path is not null);
create policy business_manual_delivery_no_direct_client on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'business-managed-deliveries-private') with check(bucket_id<>'business-managed-deliveries-private');

create function public.business_finalize_service_delivery(p_id uuid,p_revision integer,p_path text,p_bytes bigint,p_note text)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.business_service_orders%rowtype;t public.business_creative_terms%rowtype;owner_id uuid;
begin
 select user_id into owner_id from public.business_service_orders where id=p_id;
 if not found then raise exception 'service_order_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,0));
 select * into o from public.business_service_orders where id=p_id for update;
 if o.state='delivered' and o.delivery_path=p_path and o.delivery_bytes=p_bytes then return 'delivered';end if;
 if o.state<>'quality_review' or o.revision<>p_revision or o.reservation_id is null then raise exception 'service_delivery_state_invalid';end if;
 if p_path is null or p_path !~ ('^'||o.id::text||'/[0-9a-f-]{36}\.zip$') or p_bytes is null or p_bytes not between 1 and 52428800 or p_note is null or length(p_note)>2000 then raise exception 'service_delivery_invalid';end if;
 select * into t from public.business_creative_terms where id=o.term_id and user_id=o.user_id for update;
 if not found or t.status<>'active' or t.starts_at>now() or t.ends_at<=now() or not public.business_payment_journal_clear(t.payment_id,t.membership_id) then raise exception 'service_payment_review_required';end if;
 if not exists(select 1 from storage.buckets b where b.id='business-managed-deliveries-private' and b.public=false and b.file_size_limit=52428800 and b.allowed_mime_types=array['application/zip']::text[]) then raise exception 'service_private_bucket_required';end if;
 if not exists(select 1 from storage.objects s where s.bucket_id='business-managed-deliveries-private' and s.name=p_path and s.metadata->>'mimetype'='application/zip' and s.metadata->>'size'=p_bytes::text) then raise exception 'service_file_unverified';end if;
 if not exists(select 1 from public.business_creative_reservations r where r.id=o.reservation_id and r.user_id=o.user_id and r.status='reserved') then raise exception 'service_reservation_required';end if;
 perform public.business_settle_creative(o.user_id,o.reservation_id,true);
 update public.business_service_orders set state='delivered',delivery_path=p_path,delivery_bytes=p_bytes,delivered_at=now(),customer_note=p_note,revision=revision+1,updated_at=now() where id=o.id;
 return 'delivered';
end $$;

create function public.business_service_download_candidate(p_user uuid,p_id uuid)
returns text language sql stable security invoker set search_path='' as $$
 select o.delivery_path from public.business_service_orders o
 join public.business_creative_terms t on t.id=o.term_id and t.user_id=o.user_id
 join public.business_creative_reservations r on r.id=o.reservation_id and r.user_id=o.user_id
 join storage.objects s on s.bucket_id='business-managed-deliveries-private' and s.name=o.delivery_path
 join storage.buckets b on b.id=s.bucket_id
 where o.id=p_id and o.user_id=p_user and o.state in ('delivered','revision_requested') and t.status='active' and t.starts_at<=now() and t.ends_at>now() and r.status='consumed' and b.public=false and s.metadata->>'mimetype'='application/zip' and s.metadata->>'size'=o.delivery_bytes::text and public.business_payment_journal_clear(t.payment_id,t.membership_id);
$$;
revoke all on function public.business_finalize_service_delivery(uuid,integer,text,bigint,text),public.business_service_download_candidate(uuid,uuid) from public,anon,authenticated;
grant execute on function public.business_finalize_service_delivery(uuid,integer,text,bigint,text),public.business_service_download_candidate(uuid,uuid) to service_role;
