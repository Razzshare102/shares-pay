import { randomBytes, randomUUID } from 'crypto';
import { Router, type Response } from 'express';
import { PublicKey } from '@solana/web3.js';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import {
  badRequest,
  isValidSolanaAddress,
  issueToken,
  requireAuth,
  type AuthedRequest,
} from '../middleware';
import { audit, isAdminWallet, store } from '../store';

export const authRouter = Router();

/**
 * Wallet-signature authentication. The server issues a one-time challenge
 * message; the wallet signs it (ed25519); the server verifies the
 * signature against the wallet public key. Private keys and seed phrases
 * never leave the user's wallet and are never requested.
 *
 * POST /auth/challenge { wallet } -> { message, expiresAt }
 * POST /auth/verify    { wallet, signature } -> { token, user }
 * GET  /auth/me        (Bearer token) -> { wallet, isAdmin, user }
 */

authRouter.post('/challenge', (req, res: Response) => {
  const wallet = (req.body as Record<string, unknown>)?.wallet;
  if (!isValidSolanaAddress(wallet)) {
    badRequest(res, 'wallet must be a valid Solana address');
    return;
  }
  const nonce = randomBytes(16).toString('hex');
  const message =
    `SHARES PAY sign-in\nWallet: ${wallet}\nNonce: ${nonce}\n` +
    `Issued: ${new Date().toISOString()}`;
  const expiresAt = Date.now() + 5 * 60_000;
  store.challenges.set(wallet, { message, expiresAt });
  res.json({ message, expiresAt });
});

authRouter.post('/verify', (req, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const wallet = body.wallet;
  const signatureRaw = body.signature;
  if (!isValidSolanaAddress(wallet) || typeof signatureRaw !== 'string') {
    badRequest(res, 'wallet and signature are required');
    return;
  }
  const challenge = store.challenges.get(wallet);
  if (!challenge || challenge.expiresAt < Date.now()) {
    res.status(401).json({ error: 'Challenge expired; request a new one' });
    return;
  }
  // One-time use: a challenge can never be replayed.
  store.challenges.delete(wallet);

  let signature: Uint8Array;
  try {
    signature = signatureRaw.includes('=')
      ? new Uint8Array(Buffer.from(signatureRaw, 'base64'))
      : bs58.decode(signatureRaw);
  } catch {
    badRequest(res, 'signature must be base58 or base64 encoded');
    return;
  }
  if (signature.length !== 64) {
    badRequest(res, 'signature must be 64 bytes (ed25519)');
    return;
  }

  const messageBytes = new TextEncoder().encode(challenge.message);
  const publicKeyBytes = new PublicKey(wallet).toBytes();
  const valid = nacl.sign.detached.verify(messageBytes, signature, publicKeyBytes);
  if (!valid) {
    audit('auth.failed', wallet, 'Invalid wallet signature');
    res.status(401).json({ error: 'Signature verification failed' });
    return;
  }

  let user = store.users.get(wallet);
  if (!user) {
    user = {
      id: randomUUID(),
      wallet,
      email: null,
      name: null,
      status: 'active',
      createdAt: Date.now(),
    };
    store.users.set(wallet, user);
    audit('user.created', wallet, 'Wallet sign-in registration');
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Account suspended' });
    return;
  }
  audit('auth.login', wallet, 'Wallet signature verified');
  res.json({ token: issueToken(wallet), user, isAdmin: isAdminWallet(wallet) });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const wallet = req.wallet as string;
  res.json({
    wallet,
    isAdmin: isAdminWallet(wallet),
    user: store.users.get(wallet) ?? null,
  });
});
