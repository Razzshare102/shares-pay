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
    samplePriceUsd: 172.4,
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    mint: USDC_MINT,
    decimals: 6,
    coingeckoId: 'usd-coin',
    color: '#2775CA',
    samplePriceUsd: 1,
  },
  {
    symbol: 'USDT',
    name: 'Tether USD',
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    decimals: 6,
    coingeckoId: 'tether',
    color: '#26A17B',
    samplePriceUsd: 1,
  },
  {
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    coingeckoId: 'jupiter-exchange-solana',
    color: '#C7F284',
    samplePriceUsd: 0.62,
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    coingeckoId: 'raydium',
    color: '#5AC4BE',
    samplePriceUsd: 2.85,
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    coingeckoId: 'bonk',
    color: '#F5A623',
    samplePriceUsd: 0.000021,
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

export const DEMO_WALLET_ADDRESS = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

export const DEMO_BALANCES: Record<string, number> = {
  SOL: 4.25,
  USDC: 320.5,
  USDT: 150,
  JUP: 480,
  RAY: 95,
  BONK: 2500000,
};

export interface DemoMerchant {
  name: string;
  category: string;
  wallet: string;
  currency: string;
}

export const DEMO_MERCHANTS: DemoMerchant[] = [
  {
    name: 'Dhaka Coffee House',
    category: 'Café',
    wallet: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    currency: 'BDT',
  },
  {
    name: 'Shares Mart',
    category: 'Retail',
    wallet: 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH',
    currency: 'USD',
  },
  {
    name: 'Tech Gadgets BD',
    category: 'Electronics',
    wallet: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    currency: 'BDT',
  },
];
