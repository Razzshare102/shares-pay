import { randomUUID } from 'crypto';
import { Router, type Response } from 'express';
import bs58 from 'bs58';
import { badRequest, requireString, type AuthedRequest, requireAuth } from '../middleware';
import { verifyUsdcSettlement } from '../solana';
import { SUPPORTED_TOKENS, audit, store, type Payment } from '../store';

export const paymentsRouter = Router();

/**
 * POST /payments/verify { reference, signature, tokenSymbol?, tokenAmount? }
 *
 * The customer app submits the swap/transfer transaction itself (signed in
 * the customer's wallet); this endpoint independently verifies on-chain
 * that the merchant received the expected USDC before marking the request
 * settled. Guards:
 *  - request must exist, be pending, and be unexpired;
 *  - a reference can be settled only once (duplicate-payment guard);
 *  - a transaction signature can be used only once (replay guard);
 *  - destination + amount are checked from chain data, never client claims.
 */
paymentsRouter.post('/verify', async (req, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const reference = requireString(body, 'reference', 80);
  const signature = requireString(body, 'signature', 100);
  if (!reference || !signature) {
    badRequest(res, 'reference and signature are required');
    return;
  }
  try {
    if (bs58.decode(signature).length !== 64) throw new Error('bad length');
  } catch {
    badRequest(res, 'signature must be a base58 Solana transaction signature');
    return;
  }

  const request = store.paymentRequests.get(reference);
  if (!request) {
    res.status(404).json({ error: 'Payment request not found' });
    return;
  }
  if (request.status === 'paid') {
    res.status(409).json({ error: 'Payment request already paid (duplicate blocked)' });
    return;
  }
  if (request.status === 'cancelled') {
    res.status(409).json({ error: 'Payment request was cancelled' });
    return;
  }
  if (Date.now() > request.expiresAt) {
    request.status = 'expired';
    res.status(410).json({ error: 'Payment request expired' });
    return;
  }
  if (store.signatures.has(signature)) {
    res.status(409).json({ error: 'Transaction signature already used (replay blocked)' });
    return;
  }

  const tokenSymbol =
    typeof body.tokenSymbol === 'string' &&
    SUPPORTED_TOKENS.some((t) => t.symbol === body.tokenSymbol && t.enabled)
      ? body.tokenSymbol
      : null;
  const tokenAmount =
    typeof body.tokenAmount === 'number' && Number.isFinite(body.tokenAmount)
      ? body.tokenAmount
      : null;

  let verification;
  try {
    verification = await verifyUsdcSettlement({
      signature,
      merchantWallet: request.merchantWallet,
      expectedUsdc: request.expectedUsdc,
    });
  } catch (err) {
    res.status(502).json({
      error: `RPC verification failed: ${err instanceof Error ? err.message : 'unknown'}`,
    });
    return;
  }

  const payment: Payment = {
    id: randomUUID(),
    reference,
    merchantId: request.merchantId,
    payerWallet: verification.payerWallet,
    tokenSymbol,
    tokenAmount,
    usdcSettled: verification.confirmed ? verification.usdcReceived : null,
    platformFeeUsd:
      Math.round(request.expectedUsdc * (store.platformFeePct / 100) * 1e6) / 1e6,
    signature,
    status: verification.confirmed ? 'confirmed' : 'failed',
    createdAt: Date.now(),
    verifiedAt: verification.confirmed ? Date.now() : null,
  };
  store.payments.set(payment.id, payment);
  // Reserve the signature even on failure so it cannot be replayed.
  store.signatures.set(signature, payment.id);

  if (!verification.confirmed) {
    audit('payment.failed', verification.payerWallet ?? 'unknown', `${reference}: ${verification.error}`);
    res.status(422).json({ error: verification.error, payment });
    return;
  }

  request.status = 'paid';
  audit(
    'payment.settled',
    verification.payerWallet ?? 'unknown',
    `${verification.usdcReceived} USDC · ${reference}`,
  );
  res.json({ payment, paymentRequest: request });
});

/** Payment status by reference (public; no private data). */
paymentsRouter.get('/:reference', (req, res: Response) => {
  const request = store.paymentRequests.get(req.params.reference);
  if (!request) {
    res.status(404).json({ error: 'Payment request not found' });
    return;
  }
  const payments = [...store.payments.values()]
    .filter((p) => p.reference === req.params.reference)
    .sort((a, b) => b.createdAt - a.createdAt);
  res.json({ status: request.status, payments });
});

/** Merchant payment history (owner or admin). */
paymentsRouter.get('/', requireAuth, (req: AuthedRequest, res: Response) => {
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
    res.status(403).json({ error: 'Only the merchant owner can view payments' });
    return;
  }
  const payments = [...store.payments.values()]
    .filter((p) => p.merchantId === merchantId)
    .sort((a, b) => b.createdAt - a.createdAt);
  const confirmed = payments.filter((p) => p.status === 'confirmed');
  res.json({
    payments,
    stats: {
      totalPayments: payments.length,
      totalUsdcSettled: confirmed.reduce((s, p) => s + (p.usdcSettled ?? 0), 0),
      pending: [...store.paymentRequests.values()].filter(
        (r) => r.merchantId === merchantId && r.status === 'pending',
      ).length,
      failed: payments.filter((p) => p.status === 'failed').length,
    },
  });
});
