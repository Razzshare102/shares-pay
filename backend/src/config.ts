/** Backend configuration from environment. No secrets in code. */
export const config = {
  port: Number(process.env.PORT ?? 8787),
  solanaRpcUrl:
    process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com',
  authSecret: process.env.AUTH_SECRET ?? 'dev-only-insecure-secret-change-me',
  adminWallets: new Set(
    (process.env.ADMIN_WALLETS ?? '')
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean),
  ),
  platformFeePct: Number(process.env.PLATFORM_FEE_PCT ?? 0.5),
  usdcMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  // CoinGecko Analyst key for the /prices proxy. Server-side only:
  // set it in the deployment environment (e.g. Vercel project env),
  // never in the repo or the app. Empty = CoinGecko public API.
  coingeckoApiKey: process.env.COINGECKO_API_KEY ?? '',
};
