-- Order-scoped communication and manually recorded actual expenses; no accounting claims from estimates.
create table public.business_service_messages (
 id uuid primary key,
 order_id uuid not null references public.business_service_orders(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 sender text not null check(sender in ('customer','team')),
 body text not null check(length(body) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index business_service_message_order_idx on public.business_service_messages(order_id,created_at);
alter table public.business_service_messages enable row level security;
revoke all on public.business_service_messages from public,anon,authenticated;
grant select,insert on public.business_service_messages to service_role;
create function public.business_add_service_message(p_user uuid,p_order uuid,p_id uuid,p_sender text,p_body text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare m public.business_service_messages%rowtype;
begin
 if not exists(select 1 from public.business_service_orders where id=p_order and user_id=p_user) then raise exception 'service_order_not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order::text,0));
 select * into m from public.business_service_messages where id=p_id;
 if found then if m.order_id<>p_order or m.user_id<>p_user or m.sender<>p_sender or m.body<>p_body then raise exception 'service_message_conflict';end if;return m.id;end if;
 if (select count(*) from public.business_service_messages where order_id=p_order)>=500 then raise exception 'service_message_limit';end if;
 insert into public.business_service_messages(id,order_id,user_id,sender,body) values(p_id,p_order,p_user,p_sender,p_body);
 return p_id;
end $$;
revoke all on function public.business_add_service_message(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.business_add_service_message(uuid,uuid,uuid,text,text) to service_role;

create table public.business_service_expenses (
 id uuid primary key,
 order_id uuid not null references public.business_service_orders(id) on delete restrict,
 category text not null check(category in ('provider','labor','assets','other')),
 cents bigint not null check(cents between 1 and 100000000),
 description text not null check(length(description) between 1 and 500),
 incurred_on date not null,
 created_at timestamptz not null default now()
);
create index business_service_expenses_order_idx on public.business_service_expenses(order_id,incurred_on);
alter table public.business_service_expenses enable row level security;
revoke all on public.business_service_expenses from public,anon,authenticated;
grant select,insert on public.business_service_expenses to service_role;
create function public.business_record_service_expense(p_id uuid,p_order uuid,p_category text,p_cents bigint,p_description text,p_date date)
returns uuid language plpgsql security invoker set search_path='' as $$
declare e public.business_service_expenses%rowtype;
begin
 if not exists(select 1 from public.business_service_orders where id=p_order) or p_date is null or p_date>current_date then raise exception 'service_expense_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order::text,0));
 select * into e from public.business_service_expenses where id=p_id;
 if found then if e.order_id<>p_order or e.category<>p_category or e.cents<>p_cents or e.description<>p_description or e.incurred_on<>p_date then raise exception 'service_expense_conflict';end if;return e.id;end if;
 if (select count(*) from public.business_service_expenses where order_id=p_order)>=500 then raise exception 'service_expense_limit';end if;
 insert into public.business_service_expenses(id,order_id,category,cents,description,incurred_on) values(p_id,p_order,p_category,p_cents,p_description,p_date);
 return p_id;
end $$;
revoke all on function public.business_record_service_expense(uuid,uuid,text,bigint,text,date) from public,anon,authenticated;
grant execute on function public.business_record_service_expense(uuid,uuid,text,bigint,text,date) to service_role;
