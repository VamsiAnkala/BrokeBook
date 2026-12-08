-- Broke Book schema. Run in the Supabase SQL editor.
-- All money columns are integer paise (₹1 = 100).

create extension if not exists "pgcrypto";

create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  bank text not null,
  last4 text check (last4 ~ '^[0-9]{4}$'),
  network text check (network in ('visa','mastercard','rupay','amex','diners','other')) default 'other',
  billing_day smallint check (billing_day between 1 and 31),
  due_day smallint check (due_day between 1 and 31),
  color text default '#7c5cff',
  -- Full number and expiry power the "Share card" feature. The CVV is never stored.
  card_number text check (card_number is null or card_number ~ '^[0-9]{13,19}$'),
  expiry text check (expiry is null or expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$'),
  created_at timestamptz not null default now()
);

create table if not exists emis (
  id uuid primary key default gen_random_uuid(),
  card_id uuid references cards(id) on delete set null,
  title text not null,
  principal bigint not null check (principal > 0),
  interest_rate numeric(6,3) not null default 0 check (interest_rate >= 0),
  tenure_months smallint not null check (tenure_months > 0),
  emi_amount bigint not null check (emi_amount > 0),
  processing_fee bigint not null default 0,
  start_date date not null,
  status text not null default 'active' check (status in ('active','closed','foreclosed')),
  notes text,
  -- 'card' = purchase split into EMIs on a card; 'loan' = bank loan with a due day each month.
  kind text not null default 'card' check (kind in ('card','loan')),
  bank text,
  due_day smallint check (due_day is null or due_day between 1 and 31),
  created_at timestamptz not null default now()
);

create table if not exists emi_installments (
  id uuid primary key default gen_random_uuid(),
  emi_id uuid not null references emis(id) on delete cascade,
  no smallint not null,
  due_date date not null,
  principal bigint not null,
  interest bigint not null,
  total bigint not null,
  paid_at timestamptz,
  unique (emi_id, no)
);
create index if not exists emi_installments_due_idx on emi_installments (due_date);

create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'other',
  amount bigint not null check (amount >= 0),
  cycle text not null check (cycle in ('monthly','quarterly','yearly')),
  anchor_date date not null,
  card_id uuid references cards(id) on delete set null,
  payment_method text,
  trial_ends_on date,
  status text not null default 'active' check (status in ('active','paused','cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references subscriptions(id) on delete cascade,
  paid_on date not null,
  amount bigint not null
);

-- ---------------------------------------------------------------------------
-- ACCESS CONTROL
-- You asked for no login, so these policies let ANYONE holding the public anon
-- key read and write everything. The anon key ships inside the web app, so treat
-- this as a development setting only. See supabase/lockdown.sql to restrict it.
-- ---------------------------------------------------------------------------
-- Newer Supabase projects do not auto-grant API access to tables created in the SQL editor,
-- so grant it explicitly. RLS below still decides which rows are visible.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;

alter table cards enable row level security;
alter table emis enable row level security;
alter table emi_installments enable row level security;
alter table subscriptions enable row level security;
alter table subscription_payments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['cards','emis','emi_installments','subscriptions','subscription_payments']
  loop
    execute format('drop policy if exists "open_access" on %I', t);
    execute format('create policy "open_access" on %I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;
