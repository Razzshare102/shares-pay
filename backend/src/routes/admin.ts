import { Router, type Response } from 'express';
import { badRequest, requireAdmin, requireAuth, type AuthedRequest } from '../middleware';
import { SUPPORTED_TOKENS, audit, store } from '../store';

/**
 * Admin API — every route requires a session token whose wallet has the
 * admin role (ADMIN_WALLETS env / admin_users table in production).
 */
export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/stats', (_req: AuthedRequest, res: Response) => {
  const payments = [...store.payments.values()];
  const confirmed = payments.filter((p) => p.status === 'confirmed');
  res.json({
    totalUsers: store.users.size,
    totalMerchants: store.merchants.size,
    totalTransactions: payments.length,
    paymentVolumeUsd:
      confirmed.reduce((s, p) => s + (p.usdcSettled ?? 0) + p.platformFeeUsd, 0),
    usdcSettlementVolume: confirmed.reduce((s, p) => s + (p.usdcSettled ?? 0), 0),
    pendingRequests: [...store.paymentRequests.values()].filter(
      (r) => r.status === 'pending',
    ).length,
    failedTransactions: payments.filter((p) => p.status === 'failed').length,
    platformFeePct: store.platformFeePct,
  });
});

adminRouter.get('/tokens', (_req: AuthedRequest, res: Response) => {
  res.json({ tokens: SUPPORTED_TOKENS });
});

/** Enable/disable a supported token (liquidity/security management). */
adminRouter.patch('/tokens/:symbol', (req: AuthedRequest, res: Response) => {
  const token = SUPPORTED_TOKENS.find(
    (t) => t.symbol === req.params.symbol.toUpperCase(),
  );
  if (!token) {
    res.status(404).json({ error: 'Token not found' });
    return;
  }
  const enabled = (req.body as Record<string, unknown>)?.enabled;
  if (typeof enabled !== 'boolean') {
    badRequest(res, 'enabled (boolean) is required');
    return;
  }
  if (token.symbol === 'USDC' && !enabled) {
    badRequest(res, 'USDC is the settlement currency and cannot be disabled');
    return;
  }
  token.enabled = enabled;
  audit(enabled ? 'token.enabled' : 'token.disabled', req.wallet as string, token.symbol);
  res.json({ token });
});

adminRouter.get('/merchants', (_req: AuthedRequest, res: Response) => {
  res.json({ merchants: [...store.merchants.values()] });
});

adminRouter.patch('/merchants/:id', (req: AuthedRequest, res: Response) => {
  const merchant = store.merchants.get(req.params.id);
  if (!merchant) {
    res.status(404).json({ error: 'Merchant not found' });
    return;
  }
  const status = (req.body as Record<string, unknown>)?.status;
  if (status !== 'active' && status !== 'pending' && status !== 'suspended') {
    badRequest(res, 'status must be active, pending, or suspended');
    return;
  }
  merchant.status = status;
  audit('merchant.status_changed', req.wallet as string, `${merchant.businessName} -> ${status}`);
  res.json({ merchant });
});

adminRouter.get('/users', (_req: AuthedRequest, res: Response) => {
  res.json({ users: [...store.users.values()] });
});

adminRouter.patch('/users/:wallet', (req: AuthedRequest, res: Response) => {
  const user = store.users.get(req.params.wallet);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const status = (req.body as Record<string, unknown>)?.status;
  if (status !== 'active' && status !== 'suspended') {
    badRequest(res, 'status must be active or suspended');
    return;
  }
  user.status = status;
  audit('user.status_changed', req.wallet as string, `${user.wallet} -> ${status}`);
  res.json({ user });
});

/** Payment monitoring, optionally filtered: ?status=failed */
adminRouter.get('/payments', (req: AuthedRequest, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : null;
  const payments = [...store.payments.values()]
    .filter((p) => !status || p.status === status)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 200);
  res.json({ payments });
});

adminRouter.get('/fees', (_req: AuthedRequest, res: Response) => {
  res.json({ platformFeePct: store.platformFeePct });
});

adminRouter.put('/fees', (req: AuthedRequest, res: Response) => {
  const pct = (req.body as Record<string, unknown>)?.platformFeePct;
  if (typeof pct !== 'number' || !Number.isFinite(pct) || pct < 0 || pct > 10) {
    badRequest(res, 'platformFeePct must be a number between 0 and 10');
    return;
  }
  store.platformFeePct = pct;
  audit('fee.updated', req.wallet as string, `Platform fee set to ${pct}%`);
  res.json({ platformFeePct: store.platformFeePct });
});

adminRouter.get('/audit-logs', (_req: AuthedRequest, res: Response) => {
  res.json({ auditLogs: store.auditLogs.slice(0, 200) });
});
