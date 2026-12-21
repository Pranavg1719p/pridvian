# PRIDVIAN — Connect • Collaborate • Grow

PRIDVIAN is a full-stack student community and collaboration platform for discovering peers, forming teams, publishing projects with community star ratings, sharing Google Drive study resources, embedding YouTube learning playlists, competing across five transparent leaderboards, completing student academic portfolios, chatting in real time, and hosting live WebRTC audio rooms.

## Core Modules

- **Smoked Espresso & Sunset Amber Dashboard**: Obsidian glassmorphism 3-column layout featuring the hero showcase, Featured Communities, Top Projects, Drive Links, YouTube Playlists, Leaderboards preview, Team launcher, Online Members, Recent Activity, and Trending This Week.
- **Hidden Membership Selection System**: Newly registered accounts start as `newcomer` under a dark blur lock state (`"YOU ARE NOT SELECTED YET."`) while still retaining access to Profile, Settings, and their Academic Form; enforced server-side on every protected API and WebSocket handshake.
- **Projects & Star Ratings**: Create, edit, and delete projects, upload thumbnails, post project updates, submit constructive feedback, and leave verified 1–5 star ratings.
- **Drive Links & YouTube Playlists**: URL-validated Google Drive resource sharing with helpful stars and bookmarks, plus embedded YouTube playlists with genuine active-tab engagement tracking and privacy opt-out controls.
- **Student Academic Profile Form**: Comprehensive record storage for personal info, 10th and 12th board marks, competitive exams, college academics, and career goals persisted in Supabase (PostgreSQL).
- **Teams, Messaging & Discord Community**: Team creation with role assignments, applications/approvals, team workspaces, and a single community chat (Socket.IO locally, REST polling on Vercel serverless) with private messages via `@Name` / `@UserID` and a rolling 500-message retention window per room. Discord hub for free voice rooms and chat, plus automatic per-team Discord channels when a bot is configured.
- **Administrator & Moderator Panel**: User search, Selected Member grants/revocations, moderator role management, report moderation, account suspension, admin-only student academic record review, and audit logs.

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Express API (`src/server/app.ts`) running as a Vercel Serverless Function (`api/index.ts`) or persistent local Node.js + Socket.IO server (`server.ts`)
- **Database**: Supabase (PostgreSQL) with Drizzle ORM, Supavisor Transaction Pooling, CHECK constraints, foreign key indexes, and strict RLS lockdown

Optional team Discord automation: set `DISCORD_INVITE_URL` (community invite) and `DISCORD_BOT_TOKEN` + `DISCORD_GUILD_ID` (per-team channels). The bot needs Administrator, or Manage Channels + Create Invite + View Channels, in your Discord server.

## Local Development

```bash
cp .env.example .env
# Add your Supabase DATABASE_URL and SESSION_SECRET to .env
npm install
npm run dev
```

Run unit tests:

```bash
npx --yes tsx --test src/utils/pridvianRules.test.ts
```
