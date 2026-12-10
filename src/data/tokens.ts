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
    logoUrl: 'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png',
  },
  {
    symbol: 'USDC',
    name: 'USD Coin',
    mint: USDC_MINT,
    decimals: 6,
    coingeckoId: 'usd-coin',
    color: '#2775CA',
    logoUrl: 'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/logo.png',
  },
  {
    symbol: 'USDT',
    name: 'Tether USD',
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    decimals: 6,
    coingeckoId: 'tether',
    color: '#26A17B',
    logoUrl: 'https://static.datapi.jup.ag/token-icons/36574a5ee2cd469e059d070180985e59fbd57c82a54ea95763fab39973174100.webp',
  },
  {
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    decimals: 6,
    coingeckoId: 'jupiter-exchange-solana',
    color: '#C7F284',
    logoUrl: 'https://static.datapi.jup.ag/token-icons/12254fdd34fa9a0ad62075bd3872df61e28584f9519fe00c744b71b514d4c3d7.webp',
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    decimals: 6,
    coingeckoId: 'raydium',
    color: '#5AC4BE',
    logoUrl: 'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R/logo.png',
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    decimals: 5,
    coingeckoId: 'bonk',
    color: '#F5A623',
    logoUrl: 'https://static.datapi.jup.ag/token-icons/7461f749f396872bdba0559323970190e22056d87f08792ce597c00f3c23a6d0.webp',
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
