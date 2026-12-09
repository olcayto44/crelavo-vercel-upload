-- Align catalogue metadata only. Does not write to wallets or grant credits.
-- Execute only after the matching code is approved; compare-and-set from known legacy values.
begin;
do $$
declare changed integer; valid_count integer;
begin
  select count(*) into valid_count from public.credit_product_map
    where plan_id in ('plan_DTxjYMeiRPBWz','plan_R3OSfDLVHI9zi')
      and kind='credits' and credits in (9000,12000);
  if valid_count<>2 then raise exception 'business_credit_map_review_required'; end if;
  update public.credit_product_map set credits=12000,updated_at=now()
    where plan_id in ('plan_DTxjYMeiRPBWz','plan_R3OSfDLVHI9zi')
      and kind='credits' and credits=9000;
  get diagnostics changed=row_count;
  if (select count(*) from public.credit_product_map where plan_id in ('plan_DTxjYMeiRPBWz','plan_R3OSfDLVHI9zi') and kind='credits' and credits=12000)<>2 then
    raise exception 'business_credit_map_verification_failed';
  end if;
  raise notice 'Aligned % metadata rows; no wallet changes',changed;
end $$;
commit;
