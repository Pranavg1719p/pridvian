import { createApp } from '../src/server/app.ts';

// Vercel Serverless Function entrypoint (Node.js runtime on Fluid Compute)
const app = createApp();

export default app;
