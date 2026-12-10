import { createHmac, timingSafeEqual } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import bs58 from 'bs58';
import { config } from './config';
import { isAdminWallet } from './store';

export interface AuthedRequest extends Request {
  wallet?: string;
  isAdmin?: boolean;
}

// ---------------------------------------------------------------------------
// Session tokens: HMAC-signed, stateless. Payload = { wallet, exp }.
// ---------------------------------------------------------------------------

export function issueToken(wallet: string): string {
  const payload = Buffer.from(
    JSON.stringify({ wallet, exp: Date.now() + 7 * 86_400_000 }),
  ).toString('base64url');
  const sig = createHmac('sha256', config.authSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string): string | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = createHmac('sha256', config.authSecret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      wallet?: string;
      exp?: number;
    };
    if (!parsed.wallet || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.wallet;
  } catch {
    return null;
  }
}

/** Require a valid session token (wallet-signature login). */
export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const wallet = token ? verifyToken(token) : null;
  if (!wallet) {
    res.status(401).json({ error: 'Missing or invalid session token' });
    return;
  }
  req.wallet = wallet;
  req.isAdmin = isAdminWallet(wallet);
  next();
}

/** Role-based gate: admin wallets come from ADMIN_WALLETS / admin_users. */
export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.wallet || !isAdminWallet(req.wallet)) {
    res.status(403).json({ error: 'Admin role required' });
    return;
  }
  req.isAdmin = true;
  next();
}

// ---------------------------------------------------------------------------
// Rate limiting: fixed window per IP (in-memory; use Redis in production).
// ---------------------------------------------------------------------------

export function rateLimit(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      res.status(429).json({ error: 'Rate limit exceeded, retry later' });
      return;
    }
    next();
  };
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

export const FIAT_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'BDT', 'INR', 'PKR', 'NGN', 'AED', 'CAD', 'AUD',
] as const;

export function isValidSolanaAddress(address: unknown): address is string {
  if (typeof address !== 'string') return false;
  try {
    // Valid Solana address: base58 decoding to exactly 32 bytes, and
    // canonically encoded (re-encoding reproduces the input).
    const bytes = bs58.decode(address);
    return bytes.length === 32 && bs58.encode(bytes) === address;
  } catch {
    return false;
  }
}

export function badRequest(res: Response, message: string): void {
  res.status(400).json({ error: message });
}

export function requireString(
  body: Record<string, unknown>,
  field: string,
  maxLength = 200,
): string | null {
  const value = body[field];
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    return null;
  }
  return value.trim();
}

export function requirePositiveNumber(
  body: Record<string, unknown>,
  field: string,
): number | null {
  const value = body[field];
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return value;
}
