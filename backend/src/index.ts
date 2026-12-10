import express, { type NextFunction, type Request, type Response } from 'express';
import { config } from './config';
import { rateLimit } from './middleware';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { merchantsRouter } from './routes/merchants';
import { paymentRequestsRouter } from './routes/paymentRequests';
import { paymentsRouter } from './routes/payments';
import { chartRouter, pricesRouter } from './routes/prices';
import { SUPPORTED_TOKENS, store } from './store';

/**
 * SHARES PAY backend API.
 * Universal crypto payments on Solana: pay with any supported token,
 * merchants settle in USDC. See docs/API.md in the repo root.
 */
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Global rate limit; stricter limit on auth + verification endpoints.
app.use(rateLimit(300, 60_000));
app.use('/auth', rateLimit(30, 60_000));
app.use('/payments/verify', rateLimit(60, 60_000));

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'shares-pay-backend',
    version: '1.0.0',
    time: new Date().toISOString(),
    rpc: config.solanaRpcUrl,
    persistence: config.supabaseUrl ? 'supabase-configured' : 'in-memory-skeleton',
  });
});

/** Public platform config the app needs (tokens, fee). */
app.get('/config', (_req: Request, res: Response) => {
  res.json({
    platformFeePct: store.platformFeePct,
    settlementCurrency: 'USDC',
    tokens: SUPPORTED_TOKENS.filter((t) => t.enabled),
  });
});

app.use('/prices', pricesRouter);
app.use('/chart', chartRouter);
app.use('/auth', authRouter);
app.use('/merchants', merchantsRouter);
app.use('/payment-requests', paymentRequestsRouter);
app.use('/payments', paymentsRouter);
app.use('/admin', adminRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

// Exported for the Vercel serverless entry (backend/api/index.ts).
// Local listen only when this file is run directly (npm start / dev).
export default app;

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`SHARES PAY backend listening on :${config.port}`);
    if (config.authSecret === 'dev-only-insecure-secret-change-me') {
      console.warn('WARNING: AUTH_SECRET not set — using insecure dev secret');
    }
  });
}
