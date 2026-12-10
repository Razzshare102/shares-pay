import { randomUUID } from 'crypto';
import { Router, type Response } from 'express';
import {
  FIAT_CURRENCIES,
  badRequest,
  isValidSolanaAddress,
  requireAuth,
  requireString,
  type AuthedRequest,
} from '../middleware';
import { audit, store, type Merchant } from '../store';

export const merchantsRouter = Router();

/** Public merchant directory (active merchants only). */
merchantsRouter.get('/', (_req, res: Response) => {
  const merchants = [...store.merchants.values()]
    .filter((m) => m.status === 'active')
    .map(publicMerchant);
  res.json({ merchants });
});

merchantsRouter.get('/:id', (req, res: Response) => {
  const merchant = store.merchants.get(req.params.id);
  if (!merchant) {
    res.status(404).json({ error: 'Merchant not found' });
    return;
  }
  res.json({ merchant: publicMerchant(merchant) });
});

/** Register a merchant for the authenticated wallet. */
merchantsRouter.post('/', requireAuth, (req: AuthedRequest, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const businessName = requireString(body, 'businessName', 80);
  const country = requireString(body, 'country', 60);
  const category = requireString(body, 'category', 60);
  const defaultCurrency = requireString(body, 'defaultCurrency', 3);
  const settlementWallet = body.settlementWallet;
  if (!businessName || !country || !category || !defaultCurrency) {
    badRequest(res, 'businessName, country, category, defaultCurrency are required');
    return;
  }
  if (!(FIAT_CURRENCIES as readonly string[]).includes(defaultCurrency)) {
    badRequest(res, `defaultCurrency must be one of ${FIAT_CURRENCIES.join(', ')}`);
    return;
  }
  if (!isValidSolanaAddress(settlementWallet)) {
    badRequest(res, 'settlementWallet must be a valid Solana address');
    return;
  }
  const merchant: Merchant = {
    id: randomUUID(),
    ownerWallet: req.wallet as string,
    businessName,
    logoUrl: typeof body.logoUrl === 'string' ? body.logoUrl : null,
    country,
    category,
    defaultCurrency,
    settlementWallet,
    status: 'active',
    createdAt: Date.now(),
  };
  store.merchants.set(merchant.id, merchant);
  audit('merchant.registered', req.wallet as string, businessName);
  res.status(201).json({ merchant: publicMerchant(merchant) });
});

/** Update own merchant profile (owner or admin). */
merchantsRouter.patch('/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const merchant = store.merchants.get(req.params.id);
  if (!merchant) {
    res.status(404).json({ error: 'Merchant not found' });
    return;
  }
  if (merchant.ownerWallet !== req.wallet && !req.isAdmin) {
    res.status(403).json({ error: 'Only the merchant owner can update this profile' });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (body.settlementWallet !== undefined) {
    if (!isValidSolanaAddress(body.settlementWallet)) {
      badRequest(res, 'settlementWallet must be a valid Solana address');
      return;
    }
    merchant.settlementWallet = body.settlementWallet;
  }
  if (body.defaultCurrency !== undefined) {
    const currency = requireString(body, 'defaultCurrency', 3);
    if (!currency || !(FIAT_CURRENCIES as readonly string[]).includes(currency)) {
      badRequest(res, `defaultCurrency must be one of ${FIAT_CURRENCIES.join(', ')}`);
      return;
    }
    merchant.defaultCurrency = currency;
  }
  for (const field of ['businessName', 'country', 'category'] as const) {
    if (body[field] !== undefined) {
      const value = requireString(body, field, 80);
      if (!value) {
        badRequest(res, `${field} must be a non-empty string`);
        return;
      }
      merchant[field] = value;
    }
  }
  audit('merchant.updated', req.wallet as string, merchant.businessName);
  res.json({ merchant: publicMerchant(merchant) });
});

function publicMerchant(m: Merchant): Omit<Merchant, 'ownerWallet'> {
  const { ownerWallet: _owner, ...rest } = m;
  return rest;
}
