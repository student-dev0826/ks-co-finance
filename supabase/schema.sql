-- ============================================================
-- KS. Co Watch Business Finance System — Supabase SQL Schema
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query
-- Security: Create ONLY 2 partner users in Authentication -> Users
-- and DISABLE "Allow new users to sign up" under Auth -> Sign In / Providers.
-- ============================================================

-- 1. Business Settings & Bank Guide Notepad (single row, id = 1)
create table if not exists public.business_settings (
  id integer primary key default 1 check (id = 1),
  watch_cost numeric(10,2) not null default 88.00,
  utang_pct numeric(5,4) not null default 0.3500,
  opex_pct numeric(5,4) not null default 0.2500,
  reserve_pct numeric(5,4) not null default 0.1000,
  goal_pct numeric(5,4) not null default 0.1000,
  salary_pct numeric(5,4) not null default 0.2000,
  live_seller_base_pay numeric(10,2) not null default 350.00,
  live_seller_commission numeric(10,2) not null default 15.00,
  monthly_utang_target numeric(10,2) not null default 3500.00,
  callable_utang_total numeric(10,2) not null default 10000.00,
  callable_utang_months integer not null default 6,
  savings_goal_name text not null default '₱500K Goal',
  savings_goal_target numeric(12,2) not null default 500000.00,
  partner_1_name text not null default 'Partner 1',
  partner_2_name text not null default 'Partner 2',
  bank_1_name text not null default 'Account 1 (Puhunan Bank)',
  bank_1_note text not null default '100% Capital — Restock lang, bawal galawin.',
  bank_2_name text not null default 'Account 2 (OPEX Bank)',
  bank_2_note text not null default '25% Profit — Live seller, boxes, bubble wrap, ads, internet.',
  bank_3_name text not null default 'Account 3 (Savings & Utang Bank)',
  bank_3_note text not null default 'Stash 1: Utang (35%) | Stash 2: Reserve (10%) | Stash 3: ₱500K Goal (10%).',
  partner_notepad text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.business_settings (id) values (1)
on conflict (id) do nothing;

-- 2. Stock Batches (Drives Moving Weighted Average Cost per Watch)
create table if not exists public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  batch_date date not null default current_date,
  supplier text not null default '',
  quantity integer not null check (quantity > 0),
  unit_cost numeric(10,2) not null check (unit_cost >= 0),
  total_cost numeric(12,2) not null check (total_cost >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 3. Daily Sales (Locked Capital Snapshot per Sale + Exact TikTok What You Earned)
create table if not exists public.daily_sales (
  id uuid primary key default gen_random_uuid(),
  sale_date date not null default current_date,
  sale_type text not null default 'online' check (sale_type in ('online', 'wholesale')),
  quantity integer not null check (quantity > 0),
  total_price numeric(12,2) not null check (total_price >= 0),
  what_you_earned numeric(12,2) not null check (what_you_earned >= 0),
  unit_cost_snapshot numeric(10,2) not null default 88.00 check (unit_cost_snapshot >= 0),
  capital numeric(12,2) not null default 0 check (capital >= 0),
  payment_method text not null default 'GCash' check (payment_method in ('Cash', 'GCash', 'COD', 'Bank')),
  transferred boolean not null default false,
  notes text not null default '',
  batch_items jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- 4. Utang Repayment & 10k 6-Month Sinking Fund
create table if not exists public.utang_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null default current_date,
  utang_type text not null check (utang_type in ('monthly_3500', 'sinking_10k')),
  period_label text not null default '',
  amount numeric(12,2) not null check (amount > 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 5. Extra Deposits to ₱500K Savings Goal
create table if not exists public.goal_deposits (
  id uuid primary key default gen_random_uuid(),
  deposit_date date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 6. Account 2 — OPEX Expenses
create table if not exists public.opex_expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category text not null default 'Packaging & Boxes',
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  approved_both boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. Live Seller Shifts (Base + Delivered-Only Commission)
create table if not exists public.live_seller_shifts (
  id uuid primary key default gen_random_uuid(),
  shift_date date not null default current_date,
  seller_name text not null,
  hours_live numeric(4,1) not null default 4.0 check (hours_live >= 0),
  checked_out_qty integer not null default 0 check (checked_out_qty >= 0),
  delivered_qty integer not null default 0 check (delivered_qty >= 0),
  rts_qty integer not null default 0 check (rts_qty >= 0),
  payout_status text not null default 'pending' check (payout_status in ('pending', 'paid')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 8. Weekly Sunday Stock Audits
create table if not exists public.inventory_audits (
  id uuid primary key default gen_random_uuid(),
  audit_date date not null default current_date,
  expected_stock integer not null default 0,
  actual_counted integer not null default 0,
  unit_cost_snapshot numeric(10,2) not null default 88.00,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 9. Partner Kinsenas Salary Payouts (15 & 30)
create table if not exists public.salary_payouts (
  id uuid primary key default gen_random_uuid(),
  payout_date date not null default current_date,
  partner_1_amount numeric(12,2) not null default 0,
  partner_2_amount numeric(12,2) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 10. Cash Distributions / Partial Remittances
create table if not exists public.cash_distributions (
  id uuid primary key default gen_random_uuid(),
  dist_date date not null default current_date,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'proportional' check (method in ('proportional', 'puhunan_first')),
  puhunan_amount numeric(12,2) not null default 0,
  opex_amount numeric(12,2) not null default 0,
  utang_amount numeric(12,2) not null default 0,
  reserve_amount numeric(12,2) not null default 0,
  goal_amount numeric(12,2) not null default 0,
  salary_amount numeric(12,2) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- ============================================================
-- ROW LEVEL SECURITY (Private to logged-in KS. Co partners only)
-- ============================================================
alter table public.business_settings enable row level security;
alter table public.stock_batches enable row level security;
alter table public.daily_sales enable row level security;
alter table public.utang_entries enable row level security;
alter table public.goal_deposits enable row level security;
alter table public.opex_expenses enable row level security;
alter table public.live_seller_shifts enable row level security;
alter table public.inventory_audits enable row level security;
alter table public.salary_payouts enable row level security;
alter table public.cash_distributions enable row level security;

create policy "Partners full access: settings" on public.business_settings for all to authenticated using (true) with check (true);
create policy "Partners full access: stock_batches" on public.stock_batches for all to authenticated using (true) with check (true);
create policy "Partners full access: daily_sales" on public.daily_sales for all to authenticated using (true) with check (true);
create policy "Partners full access: utang_entries" on public.utang_entries for all to authenticated using (true) with check (true);
create policy "Partners full access: goal_deposits" on public.goal_deposits for all to authenticated using (true) with check (true);
create policy "Partners full access: opex_expenses" on public.opex_expenses for all to authenticated using (true) with check (true);
create policy "Partners full access: live_seller_shifts" on public.live_seller_shifts for all to authenticated using (true) with check (true);
create policy "Partners full access: inventory_audits" on public.inventory_audits for all to authenticated using (true) with check (true);
create policy "Partners full access: salary_payouts" on public.salary_payouts for all to authenticated using (true) with check (true);
create policy "Partners full access: cash_distributions" on public.cash_distributions for all to authenticated using (true) with check (true);

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
