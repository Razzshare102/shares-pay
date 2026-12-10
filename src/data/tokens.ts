import type { SupportedToken } from '../types';

export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const SOL_MINT = 'So11111111111111111111111111111111111111112';

/** Tokens that pass the platform liquidity/security allowlist. */
export const SUPPORTED_TOKENS: SupportedToken[] = [
  {
    symbol: 'SOL',
    name: 'Solana',
    mint: SOL_MINT,
    decimals: 9,
    coingeckoId: 'solana',
    color: '#14F195',
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    mint: USDC_MINT,
    decimals: 6,
    coingeckoId: 'usd-coin',
    color: '#2775CA',
  },
  {
    symbol: 'USDT',
    name: 'Tether USD',
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    decimals: 6,
    coingeckoId: 'tether',
    color: '#26A17B',
  },
  {
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    coingeckoId: 'jupiter-exchange-solana',
    color: '#C7F284',
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    coingeckoId: 'raydium',
    color: '#5AC4BE',
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    coingeckoId: 'bonk',
    color: '#F5A623',
  },
];

export function tokenBySymbol(symbol: string): SupportedToken {
  const t = SUPPORTED_TOKENS.find((x) => x.symbol === symbol);
  if (!t) throw new Error(`Unsupported token: ${symbol}`);
  return t;
}

export function tokenByMint(mint: string): SupportedToken | undefined {
  return SUPPORTED_TOKENS.find((x) => x.mint === mint);
}

export const FIAT_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'BDT',
  'INR',
  'PKR',
  'NGN',
  'AED',
  'CAD',
  'AUD',
] as const;
