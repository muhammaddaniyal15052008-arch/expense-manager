-- Run against an isolated development project as postgres; all fixtures roll back.
begin;
insert into auth.users(id,email) values
 ('11111111-aaaa-4111-8111-111111111111','expense-owner@example.invalid'),
 ('22222222-bbbb-4222-8222-222222222222','expense-stranger@example.invalid');
set local role anon;
do $$
begin
  if has_table_privilege(current_user,'public.expense_records','select') or
     has_table_privilege(current_user,'public.expense_categories','select') or
     has_table_privilege(current_user,'public.expense_budgets','select') or
     has_table_privilege(current_user,'public.expense_import_receipts','select') or
     has_function_privilege(current_user,'public.import_expense_guest_batch(jsonb)','execute') then
    raise exception 'Anonymous role unexpectedly has cloud access';
  end if;
end; $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-aaaa-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"11111111-aaaa-4111-8111-111111111111","role":"authenticated","is_anonymous":false}',true);
insert into public.expense_records(id,amount_cents,category,note,spent_on)
 values('33333333-cccc-4333-8333-333333333333',1100,'Food','Fixture',date '2026-12-24');
insert into public.expense_categories(name) values('Fixture custom');
insert into public.expense_budgets(month,amount_cents) values(date '2026-12-01',500000);
do $$ declare result jsonb; n integer;
begin
  update public.expense_records set amount_cents=1200 where id='33333333-cccc-4333-8333-333333333333' and version=1;
  get diagnostics n=row_count; if n<>1 then raise exception 'Owner edit failed'; end if;
  if not exists(select 1 from public.expense_records where id='33333333-cccc-4333-8333-333333333333' and version=2) then raise exception 'Record version did not increment'; end if;
  update public.expense_records set amount_cents=9999 where id='33333333-cccc-4333-8333-333333333333' and version=1;
  get diagnostics n=row_count; if n<>0 then raise exception 'Stale version edit succeeded'; end if;

  result:=public.import_expense_guest_batch(jsonb_build_array(
    jsonb_build_object('kind','expense','source_key',repeat('a',64),'amount_cents',500,'category','Food','note','Imported','spent_on','2026-12-24'),
    jsonb_build_object('kind','category','source_key',repeat('b',64),'name','Imported category'),
    jsonb_build_object('kind','budget','source_key',repeat('c',64),'amount_cents',999999,'month','2026-12-01')));
  if result <> '{"expenses":1,"categories":1,"budgets":0,"skipped":1}'::jsonb then raise exception 'Unexpected import: %',result; end if;
  if not exists(select 1 from public.expense_budgets where amount_cents=500000) then raise exception 'Existing budget overwritten'; end if;
  result:=public.import_expense_guest_batch(jsonb_build_array(
    jsonb_build_object('kind','expense','source_key',repeat('a',64),'amount_cents',500,'category','Food','note','Imported','spent_on','2026-12-24')));
  if (result->>'skipped')::int<>1 then raise exception 'Duplicate import not skipped'; end if;
  delete from public.expense_records where note='Imported';
  result:=public.import_expense_guest_batch(jsonb_build_array(
    jsonb_build_object('kind','expense','source_key',repeat('a',64),'amount_cents',500,'category','Food','note','Imported','spent_on','2026-12-24')));
  if (result->>'skipped')::int<>1 or exists(select 1 from public.expense_records where note='Imported') then raise exception 'Deleted imported record resurrected'; end if;
  begin
    perform public.import_expense_guest_batch(jsonb_build_array(
      jsonb_build_object('kind','expense','source_key',repeat('d',64),'amount_cents',-1,'category','Food','spent_on','2026-12-24')));
    raise exception 'Negative amount unexpectedly accepted';
  exception when check_violation then null;
  end;
  if exists(select 1 from public.expense_import_receipts where source_key=repeat('d',64)) then raise exception 'Failed import left receipt'; end if;
end; $$;
select set_config('request.jwt.claim.sub','22222222-bbbb-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"sub":"22222222-bbbb-4222-8222-222222222222","role":"authenticated","is_anonymous":false}',true);
do $$ declare n integer;
begin
  if (select count(*) from public.expense_records)<>0 or (select count(*) from public.expense_categories)<>0 or
     (select count(*) from public.expense_budgets)<>0 or (select count(*) from public.expense_import_receipts)<>0 then
    raise exception 'Cross-account data leak'; end if;
  update public.expense_records set amount_cents=1 where id='33333333-cccc-4333-8333-333333333333';
  get diagnostics n=row_count; if n<>0 then raise exception 'Cross-account update'; end if;
  delete from public.expense_records where id='33333333-cccc-4333-8333-333333333333';
  get diagnostics n=row_count; if n<>0 then raise exception 'Cross-account delete'; end if;
  update public.expense_budgets set amount_cents=1 where month=date '2026-12-01';
  get diagnostics n=row_count; if n<>0 then raise exception 'Cross-account budget update'; end if;
  delete from public.expense_budgets where month=date '2026-12-01';
  get diagnostics n=row_count; if n<>0 then raise exception 'Cross-account budget delete'; end if;
  begin
    insert into public.expense_records(user_id,amount_cents,category,spent_on)
    values('11111111-aaaa-4111-8111-111111111111',100,'Food',date '2026-12-24');
    raise exception 'Cross-account insert accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.expense_categories(user_id,name) values('11111111-aaaa-4111-8111-111111111111','Forged');
    raise exception 'Cross-account category accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.expense_budgets(user_id,month,amount_cents) values('11111111-aaaa-4111-8111-111111111111',date '2026-12-01',100);
    raise exception 'Cross-account budget accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.expense_import_receipts(user_id,kind,source_key) values('11111111-aaaa-4111-8111-111111111111','expense',repeat('a',64));
    raise exception 'Cross-account receipt accepted';
  exception when insufficient_privilege then null;
  end;
  -- Same source fingerprint is independent per user.
  if (public.import_expense_guest_batch(jsonb_build_array(jsonb_build_object('kind','expense','source_key',repeat('a',64),'amount_cents',205,'category','Food','spent_on','2026-12-24')))->>'expenses')::int<>1 then
    raise exception 'Other account import unexpectedly collided'; end if;
end; $$;
select set_config('request.jwt.claim.sub','11111111-aaaa-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"sub":"11111111-aaaa-4111-8111-111111111111","role":"authenticated","is_anonymous":false}',true);
do $$
begin
  if not exists(select 1 from public.expense_records where id='33333333-cccc-4333-8333-333333333333' and version=2 and amount_cents=1200) then
    raise exception 'Owner data altered by another account'; end if;
  if not exists(select 1 from public.expense_budgets where amount_cents=500000) then
    raise exception 'Owner budget altered by another account'; end if;
end; $$;
select 'PASS owner isolation / anon grants / import idempotency / conflict / version / rollback' as result;
rollback;
