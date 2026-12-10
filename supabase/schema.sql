-- ============================================================================
-- SHARES PAY — Supabase / PostgreSQL schema
-- Universal Solana crypto payments: pay with any supported token,
-- merchants settle in USDC. Tap. Pay. Done.
--
-- Apply in the Supabase SQL editor (or `supabase db push`). Row Level
-- Security is enabled on every table:
--   * supported_tokens / fiat_exchange_rates: public read (app config)
--   * owner rows: readable/updatable only by their owner (auth.uid())
--   * payment_requests: public read by reference (QR scan lookup),
--     writes by the owning merchant or the service role
--   * everything else: service-role (backend) only; the backend bypasses
--     RLS with the service key and enforces its own authorization.
-- Private keys / seed phrases are NEVER stored anywhere in this schema.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- users: app accounts (email/Google/wallet/guest). id matches auth.users
-- when Supabase Auth is used; wallet-only users get a generated uuid.
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  name text,
  auth_method text not null default 'wallet'
    check (auth_method in ('email', 'google', 'wallet', 'guest')),
  status text not null default 'active'
    check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- wallets: public Solana addresses linked to users (never keys/seeds).
-- ----------------------------------------------------------------------------
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  address text not null unique
    check (address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  label text,
  kind text not null default 'mobile-wallet-adapter'
    check (kind in ('mobile-wallet-adapter', 'phantom', 'solflare', 'other')),
  is_primary boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_wallets_user on public.wallets (user_id);

-- ----------------------------------------------------------------------------
-- merchants
-- ----------------------------------------------------------------------------
create table if not exists public.merchants (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references public.users (id) on delete set null,
  business_name text not null check (char_length(business_name) between 2 and 80),
  logo_url text,
  country text not null,
  category text not null,
  default_currency text not null default 'USD'
    check (default_currency in
      ('USD','EUR','GBP','BDT','INR','PKR','NGN','AED','CAD','AUD')),
  settlement_wallet text not null
    check (settlement_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  status text not null default 'active'
    check (status in ('active', 'pending', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_merchants_owner on public.merchants (owner_user_id);
create index if not exists idx_merchants_status on public.merchants (status);

-- ----------------------------------------------------------------------------
-- merchant_settings (1:1 with merchants)
-- ----------------------------------------------------------------------------
create table if not exists public.merchant_settings (
  merchant_id uuid primary key references public.merchants (id) on delete cascade,
  notifications_enabled boolean not null default true,
  default_expiry_minutes integer not null default 15
    check (default_expiry_minutes between 1 and 1440),
  webhook_url text,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- supported_tokens: liquidity/security allowlist (public read).
-- ----------------------------------------------------------------------------
create table if not exists public.supported_tokens (
  symbol text primary key,
  name text not null,
  mint text not null unique
    check (mint ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  decimals integer not null check (decimals between 0 and 18),
  coingecko_id text not null,
  color text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- token_prices: CoinGecko price snapshots (backend-written).
-- ----------------------------------------------------------------------------
create table if not exists public.token_prices (
  id uuid primary key default gen_random_uuid(),
  symbol text not null references public.supported_tokens (symbol) on delete cascade,
  price_usd numeric(30, 12) not null check (price_usd >= 0),
  change_24h_pct numeric(12, 4),
  source text not null default 'coingecko',
  fetched_at timestamptz not null default now()
);
create index if not exists idx_token_prices_symbol_time
  on public.token_prices (symbol, fetched_at desc);

-- ----------------------------------------------------------------------------
-- fiat_exchange_rates: rates per 1 USD (public read).
-- ----------------------------------------------------------------------------
create table if not exists public.fiat_exchange_rates (
  currency text primary key
    check (currency in
      ('USD','EUR','GBP','BDT','INR','PKR','NGN','AED','CAD','AUD')),
  rate_per_usd numeric(20, 8) not null check (rate_per_usd > 0),
  source text not null default 'open.er-api.com',
  fetched_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- payment_requests: merchant fiat price -> expected USDC settlement.
-- ----------------------------------------------------------------------------
create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  fiat_amount numeric(20, 2) not null check (fiat_amount > 0),
  fiat_currency text not null
    check (fiat_currency in
      ('USD','EUR','GBP','BDT','INR','PKR','NGN','AED','CAD','AUD')),
  expected_usdc numeric(20, 6) not null check (expected_usdc > 0),
  description text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'expired', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > created_at)
);
create index if not exists idx_payment_requests_merchant
  on public.payment_requests (merchant_id, created_at desc);
create index if not exists idx_payment_requests_status
  on public.payment_requests (status, expires_at);

-- ----------------------------------------------------------------------------
-- payments: settlement attempts against a request. Signature is unique —
-- the database-level replay guard.
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  payment_request_id uuid not null
    references public.payment_requests (id) on delete cascade,
  payer_wallet text
    check (payer_wallet is null or payer_wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  token_symbol text references public.supported_tokens (symbol),
  token_amount numeric(30, 9) check (token_amount is null or token_amount >= 0),
  usdc_settled numeric(20, 6) check (usdc_settled is null or usdc_settled >= 0),
  platform_fee_usd numeric(20, 6) not null default 0 check (platform_fee_usd >= 0),
  network_fee_lamports bigint check (network_fee_lamports is null or network_fee_lamports >= 0),
  signature text unique,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'confirmed', 'failed', 'refunded')),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_payments_request on public.payments (payment_request_id);
create index if not exists idx_payments_status on public.payments (status, created_at desc);
create index if not exists idx_payments_payer on public.payments (payer_wallet);

-- ----------------------------------------------------------------------------
-- swap_quotes: Jupiter ExactOut quotes shown to customers (audit trail).
-- ----------------------------------------------------------------------------
create table if not exists public.swap_quotes (
  id uuid primary key default gen_random_uuid(),
  payment_request_id uuid references public.payment_requests (id) on delete set null,
  input_mint text not null,
  output_mint text not null,
  in_amount_raw numeric(40, 0) not null check (in_amount_raw >= 0),
  out_amount_raw numeric(40, 0) not null check (out_amount_raw >= 0),
  price_impact_pct numeric(12, 6),
  slippage_bps integer not null default 50 check (slippage_bps between 0 and 5000),
  route_labels text[] not null default '{}',
  quoted_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists idx_swap_quotes_request on public.swap_quotes (payment_request_id);

-- ----------------------------------------------------------------------------
-- swap_routes: per-hop route detail for a quote.
-- ----------------------------------------------------------------------------
create table if not exists public.swap_routes (
  id uuid primary key default gen_random_uuid(),
  swap_quote_id uuid not null references public.swap_quotes (id) on delete cascade,
  hop_index integer not null check (hop_index >= 0),
  amm_label text not null,
  input_mint text not null,
  output_mint text not null,
  in_amount_raw numeric(40, 0) not null check (in_amount_raw >= 0),
  out_amount_raw numeric(40, 0) not null check (out_amount_raw >= 0),
  fee_amount_raw numeric(40, 0) check (fee_amount_raw is null or fee_amount_raw >= 0),
  unique (swap_quote_id, hop_index)
);

-- ----------------------------------------------------------------------------
-- transactions: unified user-facing history (payment / send / receive).
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete set null,
  merchant_id uuid references public.merchants (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  type text not null check (type in ('payment', 'send', 'receive')),
  counterparty text not null,
  fiat_amount numeric(20, 2),
  fiat_currency text,
  token_symbol text references public.supported_tokens (symbol),
  token_amount numeric(30, 9) not null default 0 check (token_amount >= 0),
  usdc_settled numeric(20, 6),
  network_fee_usd numeric(20, 6) not null default 0,
  platform_fee_usd numeric(20, 6) not null default 0,
  signature text,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'confirmed', 'failed', 'refunded')),
  demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_transactions_user on public.transactions (user_id, created_at desc);
create index if not exists idx_transactions_merchant on public.transactions (merchant_id, created_at desc);
create index if not exists idx_transactions_signature on public.transactions (signature);

-- ----------------------------------------------------------------------------
-- notifications
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  merchant_id uuid references public.merchants (id) on delete cascade,
  type text not null check (type in (
    'payment_successful', 'payment_received', 'payment_failed',
    'transaction_pending', 'transaction_confirmed', 'merchant_settlement',
    'payment_request_expired', 'wallet_connected', 'security_alert')),
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (user_id is not null or merchant_id is not null)
);
create index if not exists idx_notifications_user on public.notifications (user_id, created_at desc);
create index if not exists idx_notifications_merchant on public.notifications (merchant_id, created_at desc);

-- ----------------------------------------------------------------------------
-- platform_fees: fee schedule history (current = latest effective row).
-- ----------------------------------------------------------------------------
create table if not exists public.platform_fees (
  id uuid primary key default gen_random_uuid(),
  fee_pct numeric(6, 3) not null check (fee_pct >= 0 and fee_pct <= 10),
  effective_from timestamptz not null default now(),
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists idx_platform_fees_effective
  on public.platform_fees (effective_from desc);

-- ----------------------------------------------------------------------------
-- admin_users: role-based admin access.
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  wallet text unique
    check (wallet is null or wallet ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at timestamptz not null default now(),
  check (user_id is not null or wallet is not null)
);

-- ----------------------------------------------------------------------------
-- audit_logs: append-only security/operations trail.
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  actor text not null,
  detail text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_action_time
  on public.audit_logs (action, created_at desc);
create index if not exists idx_audit_logs_actor on public.audit_logs (actor, created_at desc);

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.users enable row level security;
alter table public.wallets enable row level security;
alter table public.merchants enable row level security;
alter table public.merchant_settings enable row level security;
alter table public.supported_tokens enable row level security;
alter table public.token_prices enable row level security;
alter table public.fiat_exchange_rates enable row level security;
alter table public.payment_requests enable row level security;
alter table public.payments enable row level security;
alter table public.swap_quotes enable row level security;
alter table public.swap_routes enable row level security;
alter table public.transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.platform_fees enable row level security;
alter table public.admin_users enable row level security;
alter table public.audit_logs enable row level security;

-- Public read: app configuration + prices.
create policy "supported_tokens public read" on public.supported_tokens
  for select using (true);
create policy "fiat_exchange_rates public read" on public.fiat_exchange_rates
  for select using (true);
create policy "token_prices public read" on public.token_prices
  for select using (true);
create policy "platform_fees public read" on public.platform_fees
  for select using (true);

-- Merchants are a public directory; owners manage their own row.
create policy "merchants public read" on public.merchants
  for select using (status = 'active' or owner_user_id = auth.uid());
create policy "merchants owner insert" on public.merchants
  for insert with check (owner_user_id = auth.uid());
create policy "merchants owner update" on public.merchants
  for update using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());
create policy "merchant_settings owner all" on public.merchant_settings
  for all using (
    exists (select 1 from public.merchants m
            where m.id = merchant_id and m.owner_user_id = auth.uid()))
  with check (
    exists (select 1 from public.merchants m
            where m.id = merchant_id and m.owner_user_id = auth.uid()));

-- Users/wallets: owner only.
create policy "users owner read" on public.users
  for select using (id = auth.uid());
create policy "users owner update" on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "wallets owner all" on public.wallets
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Payment requests: anyone with the reference can read (QR scan);
-- only the owning merchant creates/cancels. Settlement writes are
-- service-role only (backend verifies on-chain first).
create policy "payment_requests public read" on public.payment_requests
  for select using (true);
create policy "payment_requests owner insert" on public.payment_requests
  for insert with check (
    exists (select 1 from public.merchants m
            where m.id = merchant_id and m.owner_user_id = auth.uid()));
create policy "payment_requests owner update" on public.payment_requests
  for update using (
    exists (select 1 from public.merchants m
            where m.id = merchant_id and m.owner_user_id = auth.uid()))
  with check (
    exists (select 1 from public.merchants m
            where m.id = merchant_id and m.owner_user_id = auth.uid()));

-- Payments/transactions: visible to the involved user/merchant owner.
create policy "payments involved read" on public.payments
  for select using (
    exists (select 1 from public.payment_requests pr
            join public.merchants m on m.id = pr.merchant_id
            where pr.id = payment_request_id and m.owner_user_id = auth.uid())
    or exists (select 1 from public.wallets w
               where w.address = payer_wallet and w.user_id = auth.uid()));
create policy "transactions involved read" on public.transactions
  for select using (
    user_id = auth.uid()
    or exists (select 1 from public.merchants m
               where m.id = merchant_id and m.owner_user_id = auth.uid()));

-- Quotes: readable when tied to a public payment request.
create policy "swap_quotes public read" on public.swap_quotes
  for select using (true);
create policy "swap_routes public read" on public.swap_routes
  for select using (true);

-- Notifications: owner read + mark-read.
create policy "notifications owner read" on public.notifications
  for select using (
    user_id = auth.uid()
    or exists (select 1 from public.merchants m
               where m.id = merchant_id and m.owner_user_id = auth.uid()));
create policy "notifications owner update" on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- admin_users and audit_logs intentionally have NO public policies:
-- service-role (backend) access only.

-- ============================================================================
-- Seed data
-- ============================================================================
insert into public.supported_tokens
  (symbol, name, mint, decimals, coingecko_id, color, enabled)
values
  ('SOL',  'Solana',    'So11111111111111111111111111111111111111112', 9, 'solana',                  '#14F195', true),
  ('USDC', 'USD Coin',  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 6, 'usd-coin',                '#2775CA', true),
  ('USDT', 'Tether USD','Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 6, 'tether',                  '#26A17B', true),
  ('JUP',  'Jupiter',   'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', 6, 'jupiter-exchange-solana', '#C7F284', true),
  ('RAY',  'Raydium',   '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', 6, 'raydium',                 '#5AC4BE', true),
  ('BONK', 'Bonk',      'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', 5, 'bonk',                    '#F5A623', true)
on conflict (symbol) do update set
  name = excluded.name,
  mint = excluded.mint,
  decimals = excluded.decimals,
  coingecko_id = excluded.coingecko_id,
  color = excluded.color,
  updated_at = now();

insert into public.platform_fees (fee_pct, created_by)
select 0.5, 'seed'
where not exists (select 1 from public.platform_fees);

insert into public.fiat_exchange_rates (currency, rate_per_usd, source)
values
  ('USD', 1, 'seed'), ('EUR', 0.92, 'seed'), ('GBP', 0.79, 'seed'),
  ('BDT', 122.5, 'seed'), ('INR', 88.7, 'seed'), ('PKR', 281, 'seed'),
  ('NGN', 1550, 'seed'), ('AED', 3.6725, 'seed'), ('CAD', 1.4, 'seed'),
  ('AUD', 1.55, 'seed')
on conflict (currency) do nothing;
