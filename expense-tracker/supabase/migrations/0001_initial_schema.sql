-- ============================================================================
-- Personal Expense & Double-Entry Accounting Dashboard
-- Initial schema: profiles, accounts, categories, transactions,
-- journal_entries, journal_entry_lines, budgets, receipts, tags
-- ============================================================================

create extension if not exists "uuid-ossp";

-- ---------------------------------------------------------------------------
-- profiles: one row per authenticated user (mirrors auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  currency text not null default 'INR',
  monthly_budget numeric(14,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- accounts: cash / bank / UPI / card / wallet etc, each with a running balance
-- ---------------------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash','bank','upi','credit_card','debit_card','wallet','other')),
  opening_balance numeric(14,2) not null default 0,
  balance numeric(14,2) not null default 0,
  currency text not null default 'INR',
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_accounts_user on public.accounts(user_id);

-- ---------------------------------------------------------------------------
-- categories: expense/income categories, seeded with defaults per user
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text,
  color text,
  kind text not null default 'expense' check (kind in ('expense','income')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
create index if not exists idx_categories_user on public.categories(user_id);

-- ---------------------------------------------------------------------------
-- tags: free-form labels a user can attach to transactions
-- ---------------------------------------------------------------------------
create table if not exists public.tags (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ---------------------------------------------------------------------------
-- transactions: the user-facing record (one per expense/income event)
-- ---------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'expense' check (type in ('expense','income','transfer')),
  description text not null,
  merchant text,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'INR',
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  transfer_to_account_id uuid references public.accounts(id) on delete set null,
  occurred_at timestamptz not null default now(),
  notes text,
  entry_method text not null default 'manual' check (entry_method in ('manual','text','voice')),
  raw_input text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_transactions_user on public.transactions(user_id);
create index if not exists idx_transactions_occurred_at on public.transactions(user_id, occurred_at desc);
create index if not exists idx_transactions_category on public.transactions(category_id);
create index if not exists idx_transactions_account on public.transactions(account_id);

-- ---------------------------------------------------------------------------
-- transaction_tags: many-to-many between transactions and tags
-- ---------------------------------------------------------------------------
create table if not exists public.transaction_tags (
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (transaction_id, tag_id)
);

-- ---------------------------------------------------------------------------
-- journal_entries: the double-entry accounting header for a transaction
-- ---------------------------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  memo text,
  entry_date timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_journal_entries_user on public.journal_entries(user_id);
create index if not exists idx_journal_entries_transaction on public.journal_entries(transaction_id);

-- ---------------------------------------------------------------------------
-- journal_entry_lines: individual debit/credit lines (must balance per entry)
-- ---------------------------------------------------------------------------
create table if not exists public.journal_entry_lines (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journal_entry_id uuid not null references public.journal_entries(id) on delete cascade,
  account_label text not null,
  account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  side text not null check (side in ('debit','credit')),
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index if not exists idx_journal_lines_entry on public.journal_entry_lines(journal_entry_id);
create index if not exists idx_journal_lines_user on public.journal_entry_lines(user_id);

-- ---------------------------------------------------------------------------
-- budgets: overall monthly and per-category budgets
-- ---------------------------------------------------------------------------
create table if not exists public.budgets (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  name text not null,
  amount numeric(14,2) not null check (amount >= 0),
  period text not null default 'monthly' check (period in ('monthly','weekly','yearly')),
  starts_on date not null default date_trunc('month', now())::date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_budgets_user on public.budgets(user_id);

-- ---------------------------------------------------------------------------
-- receipts: files stored in Supabase Storage, linked to a transaction
-- ---------------------------------------------------------------------------
create table if not exists public.receipts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id uuid references public.transactions(id) on delete cascade,
  storage_path text not null,
  file_name text,
  file_size int,
  content_type text,
  created_at timestamptz not null default now()
);
create index if not exists idx_receipts_user on public.receipts(user_id);
create index if not exists idx_receipts_transaction on public.receipts(transaction_id);

-- ============================================================================
-- updated_at triggers
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_accounts_updated on public.accounts;
create trigger trg_accounts_updated before update on public.accounts
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_transactions_updated on public.transactions;
create trigger trg_transactions_updated before update on public.transactions
  for each row execute procedure public.set_updated_at();

drop trigger if exists trg_budgets_updated on public.budgets;
create trigger trg_budgets_updated before update on public.budgets
  for each row execute procedure public.set_updated_at();

-- ============================================================================
-- new user bootstrap: create profile + default accounts + default categories
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));

  insert into public.accounts (user_id, name, type, opening_balance, balance)
  values
    (new.id, 'Cash', 'cash', 0, 0),
    (new.id, 'Bank Account', 'bank', 0, 0),
    (new.id, 'UPI', 'upi', 0, 0),
    (new.id, 'Credit Card', 'credit_card', 0, 0);

  insert into public.categories (user_id, name, kind, is_default)
  values
    (new.id, 'Food & Dining', 'expense', true),
    (new.id, 'Groceries', 'expense', true),
    (new.id, 'Transportation', 'expense', true),
    (new.id, 'Fuel', 'expense', true),
    (new.id, 'Shopping', 'expense', true),
    (new.id, 'Clothing', 'expense', true),
    (new.id, 'Entertainment', 'expense', true),
    (new.id, 'Bills & Utilities', 'expense', true),
    (new.id, 'Education', 'expense', true),
    (new.id, 'Healthcare', 'expense', true),
    (new.id, 'Travel', 'expense', true),
    (new.id, 'Subscriptions', 'expense', true),
    (new.id, 'Personal Care', 'expense', true),
    (new.id, 'Electronics', 'expense', true),
    (new.id, 'Gifts', 'expense', true),
    (new.id, 'Other', 'expense', true),
    (new.id, 'Salary', 'income', true),
    (new.id, 'Other Income', 'income', true);

  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_tags enable row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_entry_lines enable row level security;
alter table public.budgets enable row level security;
alter table public.receipts enable row level security;

-- profiles
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- accounts
create policy "accounts_select_own" on public.accounts for select using (auth.uid() = user_id);
create policy "accounts_insert_own" on public.accounts for insert with check (auth.uid() = user_id);
create policy "accounts_update_own" on public.accounts for update using (auth.uid() = user_id);
create policy "accounts_delete_own" on public.accounts for delete using (auth.uid() = user_id);

-- categories
create policy "categories_select_own" on public.categories for select using (auth.uid() = user_id);
create policy "categories_insert_own" on public.categories for insert with check (auth.uid() = user_id);
create policy "categories_update_own" on public.categories for update using (auth.uid() = user_id);
create policy "categories_delete_own" on public.categories for delete using (auth.uid() = user_id);

-- tags
create policy "tags_select_own" on public.tags for select using (auth.uid() = user_id);
create policy "tags_insert_own" on public.tags for insert with check (auth.uid() = user_id);
create policy "tags_update_own" on public.tags for update using (auth.uid() = user_id);
create policy "tags_delete_own" on public.tags for delete using (auth.uid() = user_id);

-- transactions
create policy "transactions_select_own" on public.transactions for select using (auth.uid() = user_id);
create policy "transactions_insert_own" on public.transactions for insert with check (auth.uid() = user_id);
create policy "transactions_update_own" on public.transactions for update using (auth.uid() = user_id);
create policy "transactions_delete_own" on public.transactions for delete using (auth.uid() = user_id);

-- transaction_tags (scoped via owning transaction)
create policy "transaction_tags_select_own" on public.transaction_tags for select
  using (exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = auth.uid()));
create policy "transaction_tags_insert_own" on public.transaction_tags for insert
  with check (exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = auth.uid()));
create policy "transaction_tags_delete_own" on public.transaction_tags for delete
  using (exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = auth.uid()));

-- journal_entries
create policy "journal_entries_select_own" on public.journal_entries for select using (auth.uid() = user_id);
create policy "journal_entries_insert_own" on public.journal_entries for insert with check (auth.uid() = user_id);
create policy "journal_entries_update_own" on public.journal_entries for update using (auth.uid() = user_id);
create policy "journal_entries_delete_own" on public.journal_entries for delete using (auth.uid() = user_id);

-- journal_entry_lines
create policy "journal_lines_select_own" on public.journal_entry_lines for select using (auth.uid() = user_id);
create policy "journal_lines_insert_own" on public.journal_entry_lines for insert with check (auth.uid() = user_id);
create policy "journal_lines_update_own" on public.journal_entry_lines for update using (auth.uid() = user_id);
create policy "journal_lines_delete_own" on public.journal_entry_lines for delete using (auth.uid() = user_id);

-- budgets
create policy "budgets_select_own" on public.budgets for select using (auth.uid() = user_id);
create policy "budgets_insert_own" on public.budgets for insert with check (auth.uid() = user_id);
create policy "budgets_update_own" on public.budgets for update using (auth.uid() = user_id);
create policy "budgets_delete_own" on public.budgets for delete using (auth.uid() = user_id);

-- receipts
create policy "receipts_select_own" on public.receipts for select using (auth.uid() = user_id);
create policy "receipts_insert_own" on public.receipts for insert with check (auth.uid() = user_id);
create policy "receipts_delete_own" on public.receipts for delete using (auth.uid() = user_id);

-- ============================================================================
-- Storage: private "receipts" bucket + policies (bucket created if missing)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "receipts_storage_select_own"
  on storage.objects for select
  using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "receipts_storage_insert_own"
  on storage.objects for insert
  with check (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "receipts_storage_delete_own"
  on storage.objects for delete
  using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
