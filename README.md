<p align="center"><img src="assets/logo-wordmark.png" alt="SHARES PAY" width="420"></p>

# SHARES PAY — Tap. Pay. Done.

**Any Token. Anywhere.**

SHARES PAY is a universal crypto payment app on Solana. A merchant prices in
local fiat currency; the customer pays with any supported Solana token; the
app converts through Jupiter and the merchant settles in **USDC**.

Built for the CoinGecko × Superteam Long Tail hackathon — **Seeker Mobile
Apps** track. CoinGecko market data is core: live token prices and 24h
change drive every quote, balance valuation, and payment calculation.

## How a payment works

1. Merchant creates a payment request (fiat amount + currency + expiry) and
   shares it as a QR code, NFC tap, or `sharespay://` deep link.
2. Customer scans/taps and sees the merchant and amount.
3. Customer picks any supported token (SOL, USDC, USDT, JUP, RAY, BONK).
4. The app fetches live CoinGecko prices, FX rates, and a Jupiter
   ExactOut swap quote (route, price impact, slippage, fees, quote expiry).
5. Customer confirms; the wallet (Phantom/Solflare via Mobile Wallet
   Adapter) signs. Swap output routes directly to the merchant's USDC
   account.
6. The app independently verifies on-chain that the merchant's USDC balance
   increased by the settlement amount. **Success is shown only after
   verified confirmation** — never on client-side status alone.

Duplicate-payment and request-expiry guards are enforced before every
payment. Platform fee is 0.5%, disclosed before confirmation.

## Live only — real data, no simulation

SHARES PAY has one mode: **live**. Every number on screen is real or the
screen shows a loading/error state — nothing is simulated or substituted.

| | Source |
|---|---|
| Token prices + 24h change | CoinGecko API (batched, 60s cache, last-updated timestamp, rate-limit backoff with visible note) |
| Balances | Solana RPC for the connected wallet |
| Fiat conversion | Live FX rates (open.er-api.com), timestamped |
| Swap quotes | Jupiter ExactOut (route, price impact, slippage, fees, expiry) |
| Payments | Real Jupiter swap → USDC to merchant, wallet-signed, verified on-chain before success |
| Wallet | Phantom / Solflare via Mobile Wallet Adapter (Android/Seeker) |
| Merchant / admin stats | Computed from real stored requests, transactions, and config on the device |

On web there is no wallet connection (Mobile Wallet Adapter is Android
native): live CoinGecko market data still works, and wallet actions direct
you to install the Android app. No fake wallet or balances are ever shown.

## How the CoinGecko API is used

- One batched `GET /simple/price?ids=solana,usd-coin,tether,jupiter-exchange-solana,raydium,bonk&vs_currencies=usd&include_24hr_change=true`
  call covers every supported token; responses are cached for 60 seconds
  and refreshed automatically, with manual/pull refresh and a visible
  "updated HH:MM:SS" timestamp.
- HTTP 429 triggers backoff (honoring `Retry-After`) with a visible
  "rate limited — retrying" note; failures show an error state with retry.
  Prices are never replaced with placeholder values.
- Default is the public API (no key). For your own build you may set
  `EXPO_PUBLIC_COINGECKO_API_KEY` in `.env` (see `.env.example`) to use
  the Pro base URL with the `x-cg-pro-api-key` header.
- **Price proxy (recommended):** the backend exposes `GET /prices`
  (`backend/src/routes/prices.ts`), a CoinGecko proxy with a 45s cache
  and stale-on-error serving. When `EXPO_PUBLIC_API_BASE_URL` points at
  the deployed backend, the app fetches prices from `<base>/prices`
  first and falls back to direct CoinGecko only if the proxy fails.
  The owner's CoinGecko Analyst key is set **only** as the
  `COINGECKO_API_KEY` environment variable on the backend deployment
  (e.g. Vercel project → Settings → Environment Variables) — never in
  this repo and never in the app. With the key set, the proxy calls the
  CoinGecko Pro API (`source: "coingecko-pro"`); without it, the proxy
  uses the public API (`source: "coingecko-public"`). The key and
  upstream headers are never returned to clients.
- **Security:** an `EXPO_PUBLIC_*` key is embedded in the app bundle and
  can be extracted. Never ship a public production build with your key
  inside — use the backend price proxy and keep the key server-side.

## Features

- Onboarding, then wallet-first entry: connect Phantom/Solflare via Mobile
  Wallet Adapter (the only auth; no email/password, no seed phrases)
- Home dashboard: total USD balance, token balances, live SOL + token
  prices (CoinGecko), quick actions, recent transactions
- Universal Pay: fiat → any token → USDC settlement with full quote
  breakdown (rate, impact, slippage, network + platform fees, expiry)
- QR scanner (camera, permission handling, paste fallback) and QR
  generation for receive / payment requests
- NFC tap-to-pay NDEF handoff with QR fallback; tapping never charges —
  the user always reviews and confirms
- Send money (address or QR, token, amount, review, confirm) and Receive
  money (personal QR, share link, request a specific amount)
- Transaction history + details with statuses (Pending / Processing /
  Confirmed / Failed / Refunded), Solana Explorer links
- Fiat currencies: USD, EUR, GBP, BDT, INR, PKR, NGN, AED, CAD, AUD
  (live rates, timestamped)
- Light/dark themes, brand design system (Navy `#101B35`, Blue `#3867F5`,
  Purple `#8067FF`)
- Local payment notifications

## Merchant mode

From the Profile tab: **Become a merchant** (or Merchant dashboard once
registered). Stats come only from your real payment requests and
transactions; before the first payment the dashboard shows an empty state.

- Registration: business name, logo initial + color, country, category,
  default fiat currency, Solana settlement wallet (validated)
- Dashboard: total payments, today's/monthly revenue, total USDC settled,
  pending and failed counts — computed from stored payment requests and
  transactions
- Create payment: fiat amount + currency + description + expiry → payment
  request via the shared payments service, with live FX and fee preview
- Merchant QR: QR code, share link, copyable payload, live expiry
  countdown, customer-checkout shortcut, paid state from real settlement
- Analytics: revenue-by-day bars, payments-by-token, success-rate donut
  (react-native-svg)
- Settings: edit profile, settlement wallet, default currency,
  settlement-notification toggle

## Admin

Profile → **Admin** opens one dashboard over real on-device data: platform
stats computed from stored transactions/requests (labeled as on-device
records), supported-token enable/disable toggles (persisted), payment and
failed-transaction monitoring from real history, liquidity monitoring
(live Jupiter 10-USDC ExactOut probe per token; probe failures show an
error, never substitute values), platform-fee management (persisted and
applied by the payments service), and the security/audit log. Production
admin access is role-gated through the backend admin API.

## Backend & database

- `backend/` — Node + Express + TypeScript REST API: wallet-signature
  auth (ed25519 verify), merchants, payment-request CRUD, on-chain
  payment verification (destination + amount, duplicate/replay guards),
  role-gated admin API, rate limiting, audit logs. Typechecks and runs
  standalone; in-memory store mirroring the SQL schema. See
  `backend/README.md` and `docs/API.md`.
- `supabase/schema.sql` — all 16 tables (users, wallets, merchants,
  merchant_settings, supported_tokens, token_prices, fiat_exchange_rates,
  payment_requests, payments, swap_quotes, swap_routes, transactions,
  notifications, platform_fees, admin_users, audit_logs) with foreign
  keys, indexes, check constraints, RLS policies, and supported-token
  seed rows (real mainnet mints/decimals).
- `docs/API.md` — endpoint reference + Jupiter/CoinGecko/RPC integration
  notes. `docs/BUILD.md` — Android APK/AAB build, signing, EAS, FCM.

## Screens (26)

Splash · Onboarding · Home Dashboard · Wallet Connection · Wallet Balance ·
Token Selection · Universal Pay · QR Scanner · QR Payment · NFC Payment ·
Payment Confirmation · Payment Success · Payment Failed · Send Money ·
Receive Money · Transaction History · Transaction Details ·
Merchant Registration · Merchant Dashboard · Create Payment · Merchant QR ·
Merchant Analytics · Merchant Settings · Profile · Security Settings ·
Admin Dashboard

Bottom tabs: Home, Pay, Activity, Wallet, Profile. Merchant and admin
screens are stack routes reached from Profile.

## Quickstart

```bash
npm install --legacy-peer-deps
cp .env.example .env   # optional; public CoinGecko API needs no key
npx expo start         # scan with Expo Go / dev build
npm run typecheck      # tsc --noEmit
npm run export:web     # web build (dist/)
```

Android APK/AAB: see `docs/BUILD.md` (prebuild + Gradle; package
`xyz.sharespay.app`, portrait, camera + NFC permissions).

## Environment variables

See `.env.example`. All optional:

- `EXPO_PUBLIC_COINGECKO_API_KEY` — switches CoinGecko to the Pro base URL
  for your own build. Without it, the public API is used. Never commit a
  real key, and never embed one in a public production build — use the
  backend as a proxy instead (see "How the CoinGecko API is used").
- `EXPO_PUBLIC_SOLANA_RPC_URL` — RPC endpoint (default mainnet-beta public).
- `EXPO_PUBLIC_API_BASE_URL` — backend API base URL.

## Architecture

```
App.tsx                     entry, theme + navigation providers
src/
  data/tokens.ts            supported-token allowlist (mints, decimals)
  services/
    coingecko.ts            live CoinGecko prices (batched, cached, 429 backoff, error states)
    jupiter.ts              ExactOut quotes + swap tx building (v6)
    fiat.ts                 live FX rates for 10 currencies
    solana.ts               RPC balances, SPL transfer building, settlement verification
    wallet.ts               Mobile Wallet Adapter connect / sign-and-send
    payments.ts             payment requests, QR payload codec, expiry/duplicate guards, fees
    merchant.ts             merchant stats from real stored records
    storage.ts              AsyncStorage persistence (real records only)
    notifications.ts        local payment notifications
  store/AppStore.tsx        app state: wallet, balances, live prices/FX, history, merchant, admin config, audit
  components/ui.tsx         design system (Button, Card, TokenRow, headers, empty/error/price-status)
  screens/                  customer screens
  screens/merchant/         registration, dashboard, create payment, QR, analytics, settings
  screens/admin/            admin dashboard
  navigation/               bottom tabs (Home, Pay, Activity, Wallet, Profile) + stack
backend/                    Express + TypeScript API (auth, merchants, requests, verify, admin)
supabase/schema.sql         PostgreSQL schema, RLS policies, seed data
docs/                       API.md, BUILD.md
```

Stack: Expo SDK 54, React Native 0.81, TypeScript, React Navigation,
`@solana/web3.js`, Mobile Wallet Adapter, expo-camera, react-native-nfc-manager,
react-native-qrcode-svg, AsyncStorage + SecureStore.

Native-only modules (NFC, Mobile Wallet Adapter) are stubbed on web via
`metro.config.js` and guarded by platform checks. On web, live CoinGecko
market data works and wallet actions direct the user to the Android app.

## Security notes

- SHARES PAY never asks for, sees, or stores seed phrases or private keys.
  Signing happens inside the user's wallet app.
- Payment success requires independent on-chain verification of the
  merchant's USDC balance increase — client status is never trusted.
- Payment requests expire (15 min default) and references can be paid only
  once (duplicate guard).
- Only allowlisted, liquid tokens are supported; slippage is capped and
  price impact is shown before confirmation.
- Remote push (FCM) needs `google-services.json` from the project owner;
  local notifications work out of the box.

**SHARES PAY — Tap. Pay. Done. Any Token. Anywhere.**
