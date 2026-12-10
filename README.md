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

## Demo mode vs Live mode

| | Demo | Live |
|---|---|---|
| Balances | Sample (SOL/USDC/USDT/JUP/RAY/BONK) | Real, via Solana RPC |
| Prices | CoinGecko live, flagged sample fallback offline | CoinGecko live |
| Merchants | 3 sample merchants, demo checkout | Any merchant QR / link |
| Payments | Simulated, **labeled DEMO everywhere** | Real Jupiter swap → USDC, wallet-signed, on-chain verified |
| Wallet | Demo wallet | Phantom / Solflare (Mobile Wallet Adapter, Android/Seeker) |

Simulated transactions are never presented as real blockchain transactions.

## Features

- Onboarding, email/Google/guest login (local demo auth), registration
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
  Confirmed / Failed / Refunded), DEMO badges, Solana Explorer links
- Fiat currencies: USD, EUR, GBP, BDT, INR, PKR, NGN, AED, CAD, AUD
  (live rates, timestamped)
- Light/dark themes, brand design system (Navy `#101B35`, Blue `#3867F5`,
  Purple `#8067FF`)
- Local payment notifications

## Merchant mode

From the Profile tab: **Become a merchant** (or Merchant dashboard once
registered). In demo mode a sample merchant with simulated activity is
shown first, clearly labeled DEMO.

- Registration: business name, logo initial + color, country, category,
  default fiat currency, Solana settlement wallet (validated)
- Dashboard: total payments, today's/monthly revenue, total USDC settled,
  pending and failed counts — computed from stored payment requests and
  transactions (plus the labeled demo seed in demo mode)
- Create payment: fiat amount + currency + description + expiry → payment
  request via the shared payments service, with live FX and fee preview
- Merchant QR: QR code, share link, copyable payload, live expiry
  countdown, customer-checkout shortcut, demo "simulate payment received"
- Analytics: revenue-by-day bars, payments-by-token, success-rate donut
  (react-native-svg)
- Settings: edit profile, settlement wallet, default currency,
  settlement-notification toggle

## Admin (demo)

Profile → **Admin (demo)** opens one rich dashboard: platform stats
(users, merchants, transactions, payment volume, USDC settlement volume),
supported-token enable/disable toggles (persisted), merchant and user
lists, payment and failed-transaction monitoring, liquidity monitoring
(live Jupiter 10-USDC ExactOut probe per token, DEMO values only if a
probe fails), platform-fee management (persisted and applied by the
payments service), and a security/audit log. Platform lists are seeded
sample data labeled DEMO; production admin access is role-gated through
the backend admin API.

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

## Screens (28)

1. Splash · 2. Onboarding · 3. Login · 4. Registration ·
5. Home Dashboard · 6. Wallet Connection · 7. Wallet Balance ·
8. Token Selection · 9. Universal Pay · 10. QR Scanner · 11. QR Payment ·
12. NFC Payment · 13. Payment Confirmation · 14. Payment Success ·
15. Payment Failed · 16. Send Money · 17. Receive Money ·
18. Transaction History · 19. Transaction Details ·
20. Merchant Registration · 21. Merchant Dashboard · 22. Create Payment ·
23. Merchant QR · 24. Merchant Analytics · 25. Merchant Settings ·
26. User Profile · 27. Security Settings · 28. Admin Dashboard

Bottom tabs: Home, Pay, Activity, Wallet, Profile. Merchant and admin
screens are stack routes reached from Profile.

## Quickstart

```bash
npm install --legacy-peer-deps
cp .env.example .env   # optional; app runs with zero config in demo mode
npx expo start         # scan with Expo Go / dev build
npm run typecheck      # tsc --noEmit
npm run export:web     # web demo build (dist/)
```

Android APK/AAB: see `docs/BUILD.md` (prebuild + Gradle; package
`xyz.sharespay.app`, portrait, camera + NFC permissions).

## Environment variables

See `.env.example`. All optional:

- `EXPO_PUBLIC_COINGECKO_API_KEY` — switches CoinGecko to the Pro base URL.
  Without it, the public API is used. Never commit a real key.
- `EXPO_PUBLIC_SOLANA_RPC_URL` — RPC endpoint (default mainnet-beta public).
- `EXPO_PUBLIC_API_BASE_URL` — backend API base URL.

## Architecture

```
App.tsx                     entry, theme + navigation providers
src/
  data/tokens.ts            supported-token allowlist (mints, decimals), demo data
  services/
    coingecko.ts            live prices (public API / Pro via env), sample fallback
    jupiter.ts              ExactOut quotes + swap tx building (v6)
    fiat.ts                 live FX rates for 10 currencies
    solana.ts               RPC balances, SPL transfer building, settlement verification
    wallet.ts               Mobile Wallet Adapter connect / sign-and-send
    payments.ts             payment requests, QR payload codec, expiry/duplicate guards, fees
    merchant.ts             merchant stats, demo seed data, admin demo data
    storage.ts              AsyncStorage data + SecureStore session
    notifications.ts        local payment notifications
  store/AppStore.tsx        app state: mode, wallet, balances, prices, history, merchant, admin config, audit
  components/ui.tsx         design system (Button, Card, TokenRow, headers, DEMO badge)
  screens/                  customer screens
  screens/merchant/         registration, dashboard, create payment, QR, analytics, settings
  screens/admin/            admin dashboard (demo)
  navigation/               bottom tabs (Home, Pay, Activity, Wallet, Profile) + stack
backend/                    Express + TypeScript API (auth, merchants, requests, verify, admin)
supabase/schema.sql         PostgreSQL schema, RLS policies, seed data
docs/                       API.md, BUILD.md
```

Stack: Expo SDK 54, React Native 0.81, TypeScript, React Navigation,
`@solana/web3.js`, Mobile Wallet Adapter, expo-camera, react-native-nfc-manager,
react-native-qrcode-svg, AsyncStorage + SecureStore.

Native-only modules (NFC, Mobile Wallet Adapter) are stubbed on web via
`metro.config.js` and guarded by platform checks, so the web demo runs the
full demo flow in a browser.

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
