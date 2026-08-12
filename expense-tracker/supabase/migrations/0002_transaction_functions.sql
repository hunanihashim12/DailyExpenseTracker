-- ============================================================================
-- Atomic double-entry transaction functions.
-- All three entry methods (voice, text, manual) call these same functions,
-- so there is exactly one accounting engine implementation, enforced in the
-- database: every write is atomic and every journal entry is balanced.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- create_transaction_with_journal
--   Creates a transaction row + a balanced journal entry (2 lines) and
--   updates the affected account balance(s), all in a single transaction.
-- ---------------------------------------------------------------------------
create or replace function public.create_transaction_with_journal(
  p_type text,
  p_description text,
  p_merchant text,
  p_amount numeric,
  p_currency text,
  p_category_id uuid,
  p_account_id uuid,
  p_transfer_to_account_id uuid,
  p_occurred_at timestamptz,
  p_notes text,
  p_entry_method text,
  p_raw_input text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_transaction_id uuid;
  v_journal_entry_id uuid;
  v_category_name text := 'Uncategorized';
  v_account_name text;
  v_transfer_account_name text;
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be greater than zero';
  end if;

  if p_type = 'transfer' and p_transfer_to_account_id is null then
    raise exception 'transfer requires a destination account';
  end if;

  select name into v_account_name from public.accounts
    where id = p_account_id and user_id = v_user_id;
  if v_account_name is null then
    raise exception 'invalid payment account';
  end if;

  if p_category_id is not null then
    select name into v_category_name from public.categories
      where id = p_category_id and user_id = v_user_id;
  end if;

  insert into public.transactions (
    user_id, type, description, merchant, amount, currency, category_id,
    account_id, transfer_to_account_id, occurred_at, notes, entry_method, raw_input
  ) values (
    v_user_id, p_type, p_description, p_merchant, p_amount,
    coalesce(p_currency, 'INR'), p_category_id, p_account_id,
    p_transfer_to_account_id, coalesce(p_occurred_at, now()), p_notes,
    coalesce(p_entry_method, 'manual'), p_raw_input
  ) returning id into v_transaction_id;

  insert into public.journal_entries (user_id, transaction_id, memo, entry_date)
  values (v_user_id, v_transaction_id, p_description, coalesce(p_occurred_at, now()))
  returning id into v_journal_entry_id;

  if p_type = 'expense' then
    -- Expense account: DEBIT | Payment account: CREDIT
    insert into public.journal_entry_lines (user_id, journal_entry_id, account_label, category_id, side, amount)
    values (v_user_id, v_journal_entry_id, v_category_name || ' Expense', p_category_id, 'debit', p_amount);
    insert into public.journal_entry_lines (user_id, journal_entry_id, account_label, account_id, side, amount)
    values (v_user_id, v_journal_entry_id, v_account_name, p_account_id, 'credit', p_amount);

    update public.accounts set balance = balance - p_amount
      where id = p_account_id and user_id = v_user_id;

  elsif p_type = 'income' then
    -- Payment account: DEBIT | Income account: CREDIT
    insert into public.journal_entry_lines (user_id, journal_entry_id, account_label, account_id, side, amount)
    values (v_user_id, v_journal_entry_id, v_account_name, p_account_id, 'debit', p_amount);
    insert into public.journal_entry_lines (user_id, journal_entry_id, account_label, category_id, side, amount)
    values (v_user_id, v_journal_entry_id, v_category_name || ' Income', p_category_id, 'credit', p_amount);

    update public.accounts set balance = balance + p_amount
      where id = p_account_id and user_id = v_user_id;

  elsif p_type = 'transfer' then
    select name into v_transfer_account_name from public.accounts
      where id = p_transfer_to_account_id and user_id = v_user_id;
    if v_transfer_account_name is null then
      raise exception 'invalid destination account';
    end if;

    -- Destination account: DEBIT | Source account: CREDIT
    insert into public.journal_entry_lines (user_id, journal_entry_id, account_label, account_id, side, amount)
    values (v_user_id, v_journal_entry_id, v_transfer_account_name, p_transfer_to_account_id, 'debit', p_amount);
    insert into public.journal_entry_lines (user_id, journal_entry_id, account_label, account_id, side, amount)
    values (v_user_id, v_journal_entry_id, v_account_name, p_account_id, 'credit', p_amount);

    update public.accounts set balance = balance - p_amount
      where id = p_account_id and user_id = v_user_id;
    update public.accounts set balance = balance + p_amount
      where id = p_transfer_to_account_id and user_id = v_user_id;
  else
    raise exception 'unknown transaction type: %', p_type;
  end if;

  return v_transaction_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_transaction_with_journal
--   Reverses the account balance effect and deletes the transaction
--   (journal_entries / journal_entry_lines cascade on delete).
-- ---------------------------------------------------------------------------
create or replace function public.delete_transaction_with_journal(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_tx public.transactions%rowtype;
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  select * into v_tx from public.transactions
    where id = p_transaction_id and user_id = v_user_id;

  if v_tx.id is null then
    raise exception 'transaction not found';
  end if;

  if v_tx.type = 'expense' then
    update public.accounts set balance = balance + v_tx.amount
      where id = v_tx.account_id and user_id = v_user_id;
  elsif v_tx.type = 'income' then
    update public.accounts set balance = balance - v_tx.amount
      where id = v_tx.account_id and user_id = v_user_id;
  elsif v_tx.type = 'transfer' then
    update public.accounts set balance = balance + v_tx.amount
      where id = v_tx.account_id and user_id = v_user_id;
    update public.accounts set balance = balance - v_tx.amount
      where id = v_tx.transfer_to_account_id and user_id = v_user_id;
  end if;

  delete from public.transactions where id = p_transaction_id and user_id = v_user_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- update_transaction_with_journal
--   Implemented as delete-then-recreate so the journal always stays
--   balanced and account balances always stay consistent, no matter what
--   changed (amount, account, category, or type).
-- ---------------------------------------------------------------------------
create or replace function public.update_transaction_with_journal(
  p_transaction_id uuid,
  p_type text,
  p_description text,
  p_merchant text,
  p_amount numeric,
  p_currency text,
  p_category_id uuid,
  p_account_id uuid,
  p_transfer_to_account_id uuid,
  p_occurred_at timestamptz,
  p_notes text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_id uuid;
begin
  perform public.delete_transaction_with_journal(p_transaction_id);

  select public.create_transaction_with_journal(
    p_type, p_description, p_merchant, p_amount, p_currency, p_category_id,
    p_account_id, p_transfer_to_account_id, p_occurred_at, p_notes,
    'manual', null
  ) into v_new_id;

  return v_new_id;
end;
$$;

grant execute on function public.create_transaction_with_journal to authenticated;
grant execute on function public.delete_transaction_with_journal to authenticated;
grant execute on function public.update_transaction_with_journal to authenticated;
