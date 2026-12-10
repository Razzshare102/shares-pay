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

## What it does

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
| `COINGECKO_API_KEY` | Optional server-side price checks |

Full endpoint reference: `../docs/API.md`.
