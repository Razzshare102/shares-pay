# SHARES PAY — Backend API

Node.js + Express + TypeScript REST API for SHARES PAY: universal Solana
crypto payments where customers pay with any supported token and merchants
settle in **USDC**. Tap. Pay. Done.

## Run

```bash
cd backend
npm install
cp .env.example .env   # fill in AUTH_SECRET, ADMIN_WALLETS, RPC URL
npm run build
npm start              # listens on PORT (default 8787)
npm run typecheck      # tsc --noEmit
```

Health check: `GET http://localhost:8787/health`

## Deploy on Vercel (serverless)

`api/index.ts` exports the Express app as a Vercel function and
`vercel.json` rewrites every route to it, so the backend deploys as its
own Vercel project with **Root Directory = `backend`**. Set the env vars
from `.env.example` in the Vercel project settings — in particular
`COINGECKO_API_KEY` (the owner's CoinGecko Analyst key) goes there and
nowhere else: never in the repo, never in the app. Then point the app at
the deployment with `EXPO_PUBLIC_API_BASE_URL=https://<project>.vercel.app`.
Local `npm start` still works (listen happens only when run directly).

## What it does

- **CoinGecko price proxy** — `GET /prices` returns live USD prices +
  24h change for SOL, USDC, USDT, JUP, RAY, BONK in one batched
  CoinGecko `/simple/price` call (`GET /prices/:symbol` for one token).
  With `COINGECKO_API_KEY` set server-side it uses the CoinGecko Pro API
  (`source: "coingecko-pro"`); without it, the public API. 45s in-memory
  cache, stale-on-error with `X-Price-Age-Seconds` / `X-Price-Stale`
  headers, upstream 429 → stale or `503` with `Retry-After`. The API key
  and upstream headers are never returned to clients.
- **Wallet-signature auth** — `POST /auth/challenge` issues a one-time
  message, the wallet signs it (ed25519), `POST /auth/verify` checks the
  signature with tweetnacl against the wallet public key and returns an
  HMAC session token. Private keys/seed phrases are never requested.
- **Merchants** — register/update business profile + USDC settlement wallet.
- **Payment requests** — fiat amount + currency converted to expected USDC
  at creation (live FX), expiry, reference-only QR/NFC/deep-link payload.
- **Payment verification** — `POST /payments/verify` fetches the transaction
  from Solana RPC and independently checks the merchant's USDC balance
  increase (destination + amount) before marking a request settled.
  Duplicate-reference and signature-replay guards included.
- **Admin API** — role-gated (admin wallets): platform stats, supported
  token enable/disable, merchant/user management, payment + failed-payment
  monitoring, platform fee management, audit logs.
- **Hardening** — per-IP rate limiting (stricter on auth/verify), input
  validation, audit log writes for every sensitive action.

## Persistence

This skeleton runs with an in-memory store whose shapes mirror
`../supabase/schema.sql` table-for-table. For production, apply that schema
in Supabase (PostgreSQL + RLS) and swap the store calls for Supabase
queries using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (service role
stays server-side only).

## Environment

See `.env.example`. Never commit a real `.env`.

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default 8787) |
| `SOLANA_RPC_URL` | RPC for verification reads |
| `AUTH_SECRET` | HMAC secret for session tokens |
| `ADMIN_WALLETS` | Comma-separated admin Solana wallets |
| `PLATFORM_FEE_PCT` | Platform fee percent (default 0.5) |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Production persistence |
| `COINGECKO_API_KEY` | CoinGecko Analyst key for the `/prices` proxy (server-side only; empty = public API) |

Full endpoint reference: `../docs/API.md`.
