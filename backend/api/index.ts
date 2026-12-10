import app from '../src/index';

/**
 * Vercel serverless entry. All routes rewrite here (see ../vercel.json);
 * the Express app handles routing. Set COINGECKO_API_KEY and the other
 * backend env vars in the Vercel project settings — never in the repo.
 */
export default app;
