import { randomId } from '../utils/format';
import type { PaymentRequest } from '../types';

/** Platform fee charged on top of the merchant amount, disclosed pre-confirm. */
export const PLATFORM_FEE_PCT = 0.5;

/** Runtime fee set from persisted admin config (fee management). */
let currentFeePct = PLATFORM_FEE_PCT;

export function setPlatformFeePct(pct: number): void {
  if (Number.isFinite(pct) && pct >= 0 && pct <= 10) currentFeePct = pct;
}

export function getPlatformFeePct(): number {
  return currentFeePct;
}

export function platformFeeUsd(amountUsd: number): number {
  return (amountUsd * currentFeePct) / 100;
}

export function createPaymentRequest(params: {
  merchantName: string;
  merchantWallet: string;
  fiatAmount: number;
  fiatCurrency: string;
  description: string;
  expiryMinutes?: number;
}): PaymentRequest {
  const now = Date.now();
  return {
    reference: randomId('ref'),
    merchantName: params.merchantName,
    merchantWallet: params.merchantWallet,
    fiatAmount: params.fiatAmount,
    fiatCurrency: params.fiatCurrency,
    description: params.description,
    createdAt: now,
    expiresAt: now + (params.expiryMinutes ?? 15) * 60_000,
  };
}

/**
 * QR / NFC / deep-link payload. Carries the payment reference plus the
 * public request fields (merchant, amount) so any SHARES PAY install can
 * open it; no private information is included.
 */
export function encodePaymentPayload(req: PaymentRequest): string {
  // Manual query encoding: Hermes/RN URLSearchParams record-constructor and
  // custom-scheme URL parsing are unreliable, so the QR codec avoids both.
  const fields: Array<[string, string]> = [
    ['ref', req.reference],
    ['merchant', req.merchantName],
    ['wallet', req.merchantWallet],
    ['amount', String(req.fiatAmount)],
    ['currency', req.fiatCurrency],
    ['desc', req.description],
    ['exp', String(req.expiresAt)],
  ];
  const qs = fields
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `sharespay://pay?${qs}`;
}

function parseQueryString(qs: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of qs.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const rawKey = eq === -1 ? pair : pair.slice(0, eq);
    const rawVal = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      // '+' means space in payloads encoded by older URLSearchParams builds.
      out[decodeURIComponent(rawKey)] = decodeURIComponent(rawVal.replace(/\+/g, ' '));
    } catch {
      out[rawKey] = rawVal;
    }
  }
  return out;
}

export function decodePaymentPayload(raw: string): PaymentRequest | null {
  const text = raw.trim();
  try {
    if (text.startsWith('{')) {
      const j = JSON.parse(text) as Partial<PaymentRequest>;
      if (j.reference && j.merchantWallet && typeof j.fiatAmount === 'number') {
        return {
          reference: j.reference,
          merchantName: j.merchantName ?? 'Merchant',
          merchantWallet: j.merchantWallet,
          fiatAmount: j.fiatAmount,
          fiatCurrency: j.fiatCurrency ?? 'USD',
          description: j.description ?? '',
          createdAt: j.createdAt ?? Date.now(),
          expiresAt: j.expiresAt ?? Date.now() + 15 * 60_000,
        };
      }
      return null;
    }
    const match = /^sharespay:\/\/?pay\/?\?(.+)$/i.exec(text);
    if (!match) return null;
    const p = parseQueryString(match[1]);
    const amount = Number(p.amount);
    const wallet = p.wallet;
    const ref = p.ref;
    if (!wallet || !ref || !Number.isFinite(amount) || amount <= 0) return null;
    return {
      reference: ref,
      merchantName: p.merchant ?? 'Merchant',
      merchantWallet: wallet,
      fiatAmount: amount,
      fiatCurrency: p.currency ?? 'USD',
      description: p.desc ?? '',
      createdAt: Date.now(),
      expiresAt: Number(p.exp) || Date.now() + 15 * 60_000,
    };
  } catch {
    return null;
  }
}

export type GuardResult =
  | { ok: true }
  | { ok: false; reason: 'expired' | 'duplicate'; message: string };

export function guardPaymentRequest(
  req: PaymentRequest,
  paidReferences: string[],
): GuardResult {
  if (Date.now() > req.expiresAt) {
    return {
      ok: false,
      reason: 'expired',
      message: 'This payment request has expired. Ask the merchant for a new QR code.',
    };
  }
  if (paidReferences.includes(req.reference)) {
    return {
      ok: false,
      reason: 'duplicate',
      message: 'This payment request was already paid. Duplicate payment blocked.',
    };
  }
  return { ok: true };
}
