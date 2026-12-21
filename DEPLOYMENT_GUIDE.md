# PRIDVIAN Deployment Guide (Supabase + Vercel)

## 1. Supabase Database Setup

The full 34-table normalized PRIDVIAN schema (with CHECK constraints, foreign key indexes, default communities, and strict zero-trust RLS locking down `anon`/`authenticated` Data API access) is configured on Supabase PostgreSQL.

1. Open your Supabase project → **Connect** → **Transaction pooler** (port `6543`).
2. Copy the URI and replace `[YOUR-PASSWORD]` with your database password.
3. Keep this URI strictly server-side as `DATABASE_URL` (never prefix with `VITE_`).

## 2. Environment Variables (Vercel)

Set these in **Vercel Project → Settings → Environment Variables**:

- `DATABASE_URL` *(required)*: Supabase Transaction Pooler URI (`port 6543`).
- `SESSION_SECRET` *(recommended)*: Random 32-byte hex secret (`openssl rand -hex 32`) used as an HMAC pepper for session token hashes.
- `ADMIN_PASSCODE` *(required for first-time admin setup)*: Strong passcode (12+ chars) protecting `/api/auth/claim-admin` (or auto-seeding `ADMIN_EMAIL`).
- `ADMIN_EMAIL` *(optional)*: Defaults to `admin@pridvian.edu`.
- `FIREBASE_PROJECT_ID` and `VITE_FIREBASE_*` *(optional)*: Required only if using Google Sign-In.

Never commit `.env`, `firebase-applet-config.json`, or any API/database keys to GitHub.

## 3. Hosting on Vercel

- `vercel.json` builds the Vite frontend into `dist/`, serves all `/api/*` requests through `api/index.ts` (Express on Node.js Fluid Compute), and pins execution to `dub1` (closest to Supabase `eu-west-1`).
- Security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are applied automatically.
- Messaging automatically falls back to lightweight REST polling on Vercel serverless (no persistent Socket.IO server required) and auto-resets daily at 12:00 AM IST. Voice Rooms have been replaced by the Discord Community hub — set the invite link in Admin Panel → Community or via `DISCORD_INVITE_URL`.

## 4. Local Run

```bash
cp .env.example .env
npm install
npm run build
NODE_ENV=production npm start
```
