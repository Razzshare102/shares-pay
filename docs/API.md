# SHARES PAY — API & Integration Reference

SHARES PAY is a universal Solana payment app: merchants price in local
fiat, customers pay with any supported token, merchants settle in **USDC**.
This document covers the backend REST API (`backend/`) and the external
integrations used by the app.

Base URL (local): `http://localhost:8787`. All bodies are JSON.
Authenticated routes need `Authorization: Bearer <token>` from wallet
sign-in. Errors are `{ "error": "..." }` with a matching HTTP status.

## Authentication (wallet signature)

Private keys and seed phrases never leave the user's wallet and are never
requested by the API.

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/auth/challenge` | — | `{ wallet }` → one-time sign-in `message` (5 min expiry) |
| POST | `/auth/verify` | — | `{ wallet, signature }` (base58/base64 ed25519) → `{ token, user, isAdmin }`. Challenge is single-use (replay-proof). |
| GET | `/auth/me` | Bearer | Current wallet, admin flag, user record |

## Platform

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | Service status, RPC URL, persistence mode |
| GET | `/config` | — | Platform fee %, settlement currency, enabled tokens |

## Merchants

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/merchants` | — | Active merchant directory |
| GET | `/merchants/:id` | — | One merchant |
| POST | `/merchants` | Bearer | Register: `businessName, country, category, defaultCurrency, settlementWallet, logoUrl?` |
| PATCH | `/merchants/:id` | Owner/admin | Update profile, default currency, settlement wallet |

`defaultCurrency` ∈ USD, EUR, GBP, BDT, INR, PKR, NGN, AED, CAD, AUD.
`settlementWallet` must be a valid Solana address — it receives USDC.

## Payment requests

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/payment-requests` | Merchant owner | `{ merchantId, fiatAmount, fiatCurrency, description?, expiryMinutes? }` → request + `sharespay://pay?ref=…` payload. Fiat is converted to `expectedUsdc` at creation with live FX. |
| GET | `/payment-requests/:reference` | — | Public lookup for QR/NFC/deep-link scans (auto-expires) |
| GET | `/payment-requests?merchantId=` | Owner/admin | Merchant's requests, newest first |
| DELETE | `/payment-requests/:reference` | Owner/admin | Cancel a pending request (paid → 409) |

QR codes and NFC handoffs carry only the reference payload; no private
information is exposed. Requests expire (15 min default) and a reference
can be settled only once.

## Payments

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/payments/verify` | — | `{ reference, signature, tokenSymbol?, tokenAmount? }` → verifies on-chain, marks settled |
| GET | `/payments/:reference` | — | Request status + payment attempts |
| GET | `/payments?merchantId=` | Owner/admin | Merchant payment history + stats |

Verification rules (`POST /payments/verify`):

1. Request must exist, be `pending`, and be unexpired (else 404/409/410).
2. A signature can be used only once — replay returns 409.
3. The transaction is fetched from Solana RPC; it must be confirmed and
   error-free.
4. The merchant's USDC associated-token-account balance increase must be
   ≥ `expectedUsdc` (0.5% rounding tolerance) — destination and amount are
   checked from chain data, never from client claims.
5. Only then is the request marked `paid`. Client-side status is never
   trusted, and success is never shown before verified confirmation.

## Admin (role-gated)

Admin wallets come from `ADMIN_WALLETS` (backend) / `admin_users` table
(Supabase). Every route requires a Bearer token for an admin wallet.

| Method | Route | Description |
|---|---|---|
| GET | `/admin/stats` | Users, merchants, transactions, payment volume, USDC settlement volume, pending, failed, fee |
| GET | `/admin/tokens` | Supported tokens incl. disabled |
| PATCH | `/admin/tokens/:symbol` | `{ enabled }` — USDC cannot be disabled |
| GET | `/admin/merchants` | All merchants |
| PATCH | `/admin/merchants/:id` | `{ status: active\|pending\|suspended }` |
| GET | `/admin/users` | All users |
| PATCH | `/admin/users/:wallet` | `{ status: active\|suspended }` |
| GET | `/admin/payments?status=` | Payment monitoring (e.g. `status=failed`) |
| GET / PUT | `/admin/fees` | Read / set platform fee % (0–10) |
| GET | `/admin/audit-logs` | Append-only audit trail |

Rate limits: 300 req/min/IP globally, 30/min on `/auth`, 60/min on
`/payments/verify`. Sensitive actions write audit log entries.

## External integrations (app)

### CoinGecko (core market data)

- Public API by default: `https://api.coingecko.com/api/v3/simple/price`
  with `ids=solana,usd-coin,tether,jupiter-exchange-solana,raydium,bonk`,
  `vs_currencies=usd`, `include_24hr_change=true`.
- With `EXPO_PUBLIC_COINGECKO_API_KEY` set, the app switches to the Pro
  base `https://pro-api.coingecko.com/api/v3` with the
  `x-cg-pro-api-key` header. Never commit a real key.
- Prices drive balance valuation and payment calculation. One batched
  call covers all tokens; responses are cached 60 s with a visible
  last-updated timestamp. HTTP 429 triggers backoff honoring
  `Retry-After`, with a visible rate-limit note. On failure the UI shows
  an error state with retry — prices are never substituted.
- Security: `EXPO_PUBLIC_*` keys are embedded in the app bundle. Use a
  key only in your own build; for public production, proxy CoinGecko
  through the backend and keep the key server-side.

### Jupiter Swap API v6

- Quote: `GET https://quote-api.jup.ag/v6/quote` with
  `swapMode=ExactOut`, `outputMint=<USDC mint>`,
  `amount=<expected USDC in raw units>`, `slippageBps=50`.
  ExactOut guarantees the merchant receives the full settlement amount;
  the customer pays whatever input amount the route requires.
- Swap tx: `POST https://quote-api.jup.ag/v6/swap` with
  `destinationTokenAccount` set to the merchant's USDC ATA, so settlement
  lands with the merchant in the same transaction.
- The app displays route labels, price impact, slippage, network fee,
  platform fee, and quote expiry (30 s) before confirmation. Admin
  liquidity monitoring probes a 10 USDC ExactOut quote per token.
- Paying in USDC skips the swap: a direct SPL transfer to the merchant.

### Solana RPC

- Default `https://api.mainnet-beta.solana.com`, overridable with
  `EXPO_PUBLIC_SOLANA_RPC_URL` (app) / `SOLANA_RPC_URL` (backend).
- Reads: SOL + SPL balances, transaction fetch for settlement
  verification (pre/post token balances of the merchant USDC ATA).
- Signing happens only inside the user's wallet via Mobile Wallet
  Adapter (Phantom/Solflare on Android/Seeker). The app and backend
  never hold keys.

### Fiat exchange rates

- `https://open.er-api.com/v6/latest/USD` (free, no key), rates per
  1 USD for USD, EUR, GBP, BDT, INR, PKR, NGN, AED, CAD, AUD.
- The UI shows the live rate and fetch time; failures show an error state.

### Supported tokens

| Symbol | Mint | Decimals | CoinGecko ID |
|---|---|---|---|
| SOL | `So11111111111111111111111111111111111111112` | 9 | `solana` |
| USDC | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | 6 | `usd-coin` |
| USDT | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` | 6 | `tether` |
| JUP | `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN` | 6 | `jupiter-exchange-solana` |
| RAY | `4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R` | 6 | `raydium` |
| BONK | `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` | 5 | `bonk` |

Only allowlisted tokens that pass liquidity/security checks are supported.
USDC is the settlement currency.

## Database

`supabase/schema.sql` defines all 16 tables (users, wallets, merchants,
merchant_settings, supported_tokens, token_prices, fiat_exchange_rates,
payment_requests, payments, swap_quotes, swap_routes, transactions,
notifications, platform_fees, admin_users, audit_logs) with foreign keys,
indexes, check constraints, RLS policies, and seed rows. The backend
skeleton mirrors these shapes in memory; production swaps in Supabase
queries with the service-role key kept server-side only.
