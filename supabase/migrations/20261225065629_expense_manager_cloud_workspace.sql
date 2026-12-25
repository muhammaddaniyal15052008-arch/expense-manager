-- Expense Manager cloud workspace. Every row belongs to one Supabase Auth user.
create table public.expense_records (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 9007199254740991),
  category text not null check (char_length(btrim(category)) between 1 and 40 and category = btrim(category)),
  note text not null default '' check (char_length(note) <= 300),
  spent_on date not null check (spent_on >= date '1900-01-01' and spent_on <= date '9999-12-31'),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index expense_records_user_date_idx on public.expense_records (user_id, spent_on desc, id);

create table public.expense_categories (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40 and name = btrim(name) and lower(name) <> 'all'),
  name_key text generated always as (lower(name)) stored,
  created_at timestamptz not null default now(),
  primary key (user_id, name_key)
);
create table public.expense_budgets (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month date not null check (extract(day from month) = 1 and month >= date '1900-01-01' and month <= date '9999-12-01'),
  amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 9007199254740991),
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);
-- Receipts prevent repeated guest imports, even if an imported expense is later deleted.
create table public.expense_import_receipts (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('expense','category','budget')),
  source_key text not null check (source_key ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, source_key)
);

alter table public.expense_records enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expense_budgets enable row level security;
alter table public.expense_import_receipts enable row level security;
revoke all on public.expense_records, public.expense_categories, public.expense_budgets, public.expense_import_receipts from public, anon, authenticated;
grant select, insert, update, delete on public.expense_records, public.expense_budgets to authenticated;
grant select, insert on public.expense_categories, public.expense_import_receipts to authenticated;

create policy "Own expenses read" on public.expense_records for select to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own expenses create" on public.expense_records for insert to authenticated with check ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own expenses edit" on public.expense_records for update to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own expenses delete" on public.expense_records for delete to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));

create policy "Own categories read" on public.expense_categories for select to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own categories create" on public.expense_categories for insert to authenticated with check ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));

create policy "Own budgets read" on public.expense_budgets for select to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own budgets create" on public.expense_budgets for insert to authenticated with check ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own budgets edit" on public.expense_budgets for update to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false)) with check ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own budgets delete" on public.expense_budgets for delete to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));

create policy "Own import receipts read" on public.expense_import_receipts for select to authenticated using ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));
create policy "Own import receipts create" on public.expense_import_receipts for insert to authenticated with check ((select auth.uid()) = user_id and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean),false));

-- The server, not the browser, increments row versions for optimistic concurrency.
create function public.expense_touch_version() returns trigger
language plpgsql security invoker set search_path = pg_catalog, public
as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;
create trigger expense_records_touch before update on public.expense_records
for each row execute function public.expense_touch_version();
create trigger expense_budgets_touch before update on public.expense_budgets
for each row execute function public.expense_touch_version();
revoke all on function public.expense_touch_version() from public, anon, authenticated;

-- A batch is transactional. Invoker security retains RLS, and owner is never supplied
-- by the caller. Conflict handling leaves existing cloud rows unchanged.
create function public.import_expense_guest_batch(p_entries jsonb) returns jsonb
language plpgsql security invoker set search_path = pg_catalog, public, auth
as $$
declare
  owner_id uuid := auth.uid();
  item jsonb;
  item_kind text;
  item_key text;
  affected integer;
  expense_count integer := 0;
  category_count integer := 0;
  budget_count integer := 0;
  skipped_count integer := 0;
begin
  if owner_id is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    raise exception 'Sign in before importing.' using errcode = '42501';
  end if;
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) > 250 then
    raise exception 'Import must be an array of at most 250 entries.' using errcode = '22023';
  end if;
  for item in select value from jsonb_array_elements(p_entries)
  loop
    item_kind := item->>'kind';
    item_key := item->>'source_key';
    if jsonb_typeof(item) <> 'object' or item_kind is null or item_kind not in ('expense','category','budget')
      or item_key is null or item_key !~ '^[a-f0-9]{64}$' then
      raise exception 'Invalid import entry.' using errcode = '22023';
    end if;
    insert into public.expense_import_receipts(user_id,kind,source_key)
      values(owner_id,item_kind,item_key) on conflict (user_id,kind,source_key) do nothing;
    get diagnostics affected = row_count;
    if affected = 0 then skipped_count := skipped_count + 1; continue; end if;
    if item_kind = 'expense' then
      insert into public.expense_records(user_id,amount_cents,category,note,spent_on)
      values(owner_id,(item->>'amount_cents')::bigint,item->>'category',coalesce(item->>'note',''),(item->>'spent_on')::date);
      expense_count := expense_count + 1;
    elsif item_kind = 'category' then
      insert into public.expense_categories(user_id,name) values(owner_id,item->>'name')
      on conflict (user_id,name_key) do nothing;
      get diagnostics affected = row_count;
      category_count := category_count + affected;
      skipped_count := skipped_count + (1 - affected);
    else
      insert into public.expense_budgets(user_id,month,amount_cents)
      values(owner_id,(item->>'month')::date,(item->>'amount_cents')::bigint)
      on conflict (user_id,month) do nothing;
      get diagnostics affected = row_count;
      budget_count := budget_count + affected;
      skipped_count := skipped_count + (1 - affected);
    end if;
  end loop;
  return jsonb_build_object('expenses',expense_count,'categories',category_count,'budgets',budget_count,'skipped',skipped_count);
end;
$$;
revoke all on function public.import_expense_guest_batch(jsonb) from public, anon, authenticated;
grant execute on function public.import_expense_guest_batch(jsonb) to authenticated;
