import { randomBytes, randomUUID } from 'crypto';
import { Router, type Response } from 'express';
import {
  FIAT_CURRENCIES,
  badRequest,
  requireAuth,
  requirePositiveNumber,
  requireString,
  type AuthedRequest,
} from '../middleware';
import { fiatToUsd } from '../solana';
import { audit, store, type PaymentRequest } from '../store';

export const paymentRequestsRouter = Router();

/**
 * Payment requests: merchant prices in fiat, customer pays any token,
 * merchant settles in USDC. The QR/NFC/deep-link payload carries only the
 * reference; full details are fetched here so nothing private is exposed.
 */

paymentRequestsRouter.post('/', requireAuth, async (req: AuthedRequest, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const merchantId = requireString(body, 'merchantId', 64);
  const fiatAmount = requirePositiveNumber(body, 'fiatAmount');
  const fiatCurrency = requireString(body, 'fiatCurrency', 3);
  const description =
    typeof body.description === 'string' ? body.description.slice(0, 200) : '';
  const expiryMinutes =
    typeof body.expiryMinutes === 'number' && body.expiryMinutes > 0
      ? Math.min(body.expiryMinutes, 24 * 60)
      : 15;

  if (!merchantId || fiatAmount === null || !fiatCurrency) {
    badRequest(res, 'merchantId, fiatAmount, fiatCurrency are required');
    return;
  }
  if (!(FIAT_CURRENCIES as readonly string[]).includes(fiatCurrency)) {
    badRequest(res, `fiatCurrency must be one of ${FIAT_CURRENCIES.join(', ')}`);
    return;
  }
  const merchant = store.merchants.get(merchantId);
  if (!merchant) {
    res.status(404).json({ error: 'Merchant not found' });
    return;
  }
  if (merchant.ownerWallet !== req.wallet && !req.isAdmin) {
    res.status(403).json({ error: 'Only the merchant owner can create requests' });
    return;
  }
  if (merchant.status !== 'active') {
    res.status(403).json({ error: 'Merchant is not active' });
    return;
  }

  let expectedUsdc: number;
  try {
    expectedUsdc = await fiatToUsd(fiatAmount, fiatCurrency);
  } catch (err) {
    res.status(502).json({
      error: `FX conversion failed: ${err instanceof Error ? err.message : 'unknown'}`,
    });
    return;
  }

  const now = Date.now();
  const request: PaymentRequest = {
    id: randomUUID(),
    reference: `ref_${randomBytes(9).toString('base64url')}`,
    merchantId: merchant.id,
    merchantName: merchant.businessName,
    merchantWallet: merchant.settlementWallet,
    fiatAmount,
    fiatCurrency,
    expectedUsdc: Math.round(expectedUsdc * 1e6) / 1e6,
    description,
    status: 'pending',
    createdAt: now,
    expiresAt: now + expiryMinutes * 60_000,
  };
  store.paymentRequests.set(request.reference, request);
  audit(
    'payment_request.created',
    req.wallet as string,
    `${fiatAmount} ${fiatCurrency} · ${request.reference}`,
  );
  res.status(201).json({
    paymentRequest: request,
    payload: `sharespay://pay?ref=${request.reference}`,
  });
});

/** Public read by reference — what a scanning customer app fetches. */
paymentRequestsRouter.get('/:reference', (req, res: Response) => {
  const request = store.paymentRequests.get(req.params.reference);
  if (!request) {
    res.status(404).json({ error: 'Payment request not found' });
    return;
  }
  if (request.status === 'pending' && Date.now() > request.expiresAt) {
    request.status = 'expired';
  }
  res.json({ paymentRequest: request });
});

/** List requests for a merchant (owner or admin). */
paymentRequestsRouter.get('/', requireAuth, (req: AuthedRequest, res: Response) => {
  const merchantId = typeof req.query.merchantId === 'string' ? req.query.merchantId : null;
  if (!merchantId) {
    badRequest(res, 'merchantId query parameter is required');
    return;
  }
  const merchant = store.merchants.get(merchantId);
  if (!merchant) {
    res.status(404).json({ error: 'Merchant not found' });
    return;
  }
  if (merchant.ownerWallet !== req.wallet && !req.isAdmin) {
    res.status(403).json({ error: 'Only the merchant owner can list requests' });
    return;
  }
  const requests = [...store.paymentRequests.values()]
    .filter((r) => r.merchantId === merchantId)
    .sort((a, b) => b.createdAt - a.createdAt);
  res.json({ paymentRequests: requests });
});

/** Cancel a pending request (owner or admin). Paid requests cannot cancel. */
paymentRequestsRouter.delete('/:reference', requireAuth, (req: AuthedRequest, res: Response) => {
  const request = store.paymentRequests.get(req.params.reference);
  if (!request) {
    res.status(404).json({ error: 'Payment request not found' });
    return;
  }
  const merchant = store.merchants.get(request.merchantId);
  if (merchant && merchant.ownerWallet !== req.wallet && !req.isAdmin) {
    res.status(403).json({ error: 'Only the merchant owner can cancel this request' });
    return;
  }
  if (request.status === 'paid') {
    res.status(409).json({ error: 'Paid requests cannot be cancelled' });
    return;
  }
  request.status = 'cancelled';
  audit('payment_request.cancelled', req.wallet as string, request.reference);
  res.json({ paymentRequest: request });
});
