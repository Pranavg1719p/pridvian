import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { isDatabaseConfigured } from '../db/index.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import authRoutes from './routes/authRoutes.ts';
import communityRoutes from './routes/communityRoutes.ts';
import resourceRoutes from './routes/resourceRoutes.ts';
import collabRoutes from './routes/collabRoutes.ts';
import adminRoutes from './routes/adminRoutes.ts';
import publicConfigRoutes from './routes/publicConfigRoutes.ts';
import engineeringAssessmentRoutes from './routes/engineeringAssessmentRoutes.ts';

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      case '"':
        return '&quot;';
      default:
        return c;
    }
  });
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    if (process.env.CROSS_SITE_COOKIES !== 'true') {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader(
        'Content-Security-Policy',
        "frame-ancestors 'none'; base-uri 'self'; object-src 'none'"
      );
    }
    next();
  });

  // Never allow shared caches to store authenticated API responses or errors.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, databaseConfigured: isDatabaseConfigured() });
  });

  // Deterministic SVG avatar endpoint so every profile & member avatar loads reliably
  app.get('/api/avatar/:name', (req, res) => {
    const rawName = decodeURIComponent(req.params.name || 'P').trim().slice(0, 60);
    const parts = rawName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : rawName.slice(0, 2).toUpperCase() || 'PR';
    const legacyTeal = new Set([
      '0e4d45',
      '10544b',
      '134e4a',
      '0f4c5c',
      '164e63',
      '115e59',
      '155e75',
    ]);
    const cleanBg = String(req.query.bg || '2B2117')
      .replace(/[^a-fA-F0-9]/g, '')
      .slice(0, 6)
      .toLowerCase();
    const rawBg = !cleanBg || legacyTeal.has(cleanBg) ? '3A2616' : cleanBg;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#${rawBg}"/>
      <stop offset="100%" stop-color="#14171E"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="64" fill="url(#g)"/>
  <circle cx="64" cy="64" r="61" fill="none" stroke="#F59E08" stroke-opacity="0.4" stroke-width="2"/>
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#F8FAFC" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="44" font-weight="700">${escapeXml(initials)}</text>
</svg>`;

    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(svg);
  });

  app.use('/api', async (req, res, next) => {
    if (req.path === '/health' || req.path.startsWith('/avatar/')) {
      next();
      return;
    }
    if (!isDatabaseConfigured()) {
      res.status(503).json({
        error: 'Database is not configured. Set DATABASE_URL in your server environment variables.',
      });
      return;
    }
    try {
      await ensureDatabaseSeeded();
      next();
    } catch (err) {
      console.error('Database initialization failed:', err);
      res.status(500).json({ error: 'Database initialization failed. Please try again.' });
    }
  });

  app.use('/api', publicConfigRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/engineering-assessment', engineeringAssessmentRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', communityRoutes);
  app.use('/api', resourceRoutes);
  app.use('/api', collabRoutes);

  // Unknown API route handler
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler — never leak stack traces or internal database errors
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'An unexpected server error occurred. Please try again.' });
  });

  return app;
}
