# Architecture

Technical reference for how TubeQueue is put together.

## Commands

```bash
npm run dev          # Start dev server on port 9002 (Turbopack)
npm run build        # Production build
npm run lint         # ESLint
npm run typecheck    # TypeScript type-check (no emit)
npm run genkit:dev   # Start Genkit AI dev server
npm run test         # Run Vitest unit/integration/API tests
npm run test:e2e     # Run Playwright e2e tests
npm run db:generate  # Generate a Drizzle migration from src/db/schema.ts
npm run db:migrate   # Apply pending Drizzle migrations
npm run db:studio    # Open Drizzle Studio against the local database
docker-compose up -d # Start the local Postgres container (localhost:5433)
```

## Architecture

**TubeQueue** is a collaborative jukebox: a host signs up/logs in, connects YouTube via OAuth, selects a playlist, then guests can search and add songs to it. The app runs on Next.js 15 App Router with **Postgres** (via Drizzle ORM) as its database and a custom cookie-session auth system — no Firebase.

### Two user roles

- **Host** (`/host`) — must have a session (see Auth below). Connects their YouTube account via OAuth, selects a target playlist, and can play the queue via an embedded YouTube IFrame player (`AutomixPlayer.tsx`).
- **Guest** (`/`) — anonymous. Searches YouTube and adds songs to the host's active playlist.

### Auth

`src/lib/auth.ts` (server-only) implements signup/login/logout with bcrypt password hashing and an opaque, DB-backed session token:

- `login`/`signup` create a random 32-byte session token, store it in the `sessions` table, and set it as an `httpOnly` cookie (`session_token`).
- `getCurrentUser()` looks up the cookie's token in `sessions` joined to `users`; returns `null` if missing/expired.
- Only one active session per user (a new login replaces the old session row).
- `src/lib/auth-actions.ts` wraps these in Server Actions (`loginAction`, `signupAction`, `logoutAction`) used directly by `<form action={...}>` in `/login` and the host page.
- The `/host` page is a Server Component: it calls `getCurrentUser()` and `redirect('/login')` if absent, so there's no client-side auth-check flicker.

### Token security model

YouTube OAuth tokens are **never exposed to guests**. The flow is:

1. Host connects YouTube → tokens saved to the `youtube_auth` table, keyed by `userId` (one row per host).
2. The public `jukebox_status` table (a singleton row, `id = 1`) stores only `isActive`, `selectedPlaylistId`, `hostUserId` — no tokens.
3. When a guest adds a song, `/api/youtube/add-to-playlist-guest` calls `getJukeboxStatusWithValidToken()` (`src/lib/youtube-server.ts`), which reads the active host's tokens server-side and refreshes them if expired.
4. Disconnecting YouTube (`logoutHost`) clears the tokens and deactivates `jukebox_status` if that user was the active host (`deactivateJukeboxIfHost`), so a stale `hostUserId` with no tokens can't linger.

**Logging out ≠ disconnecting YouTube.** "Log Out" only ends the host's browser session; the YouTube tokens and the active jukebox are deliberately left intact so guests can keep queueing songs after the host closes their laptop. Only "Disconnect YouTube Account" tears down the connection. (This differs from the pre-Postgres version, where logout also wiped the tokens.)

### Database (Postgres + Drizzle)

- Schema: `src/db/schema.ts` — tables `users`, `sessions`, `youtube_auth`, `playlist_settings`, `jukebox_status`.
- Client: `src/db/index.ts` exports `db`, a Drizzle instance over a `postgres.js` connection pool, reading `DATABASE_URL`.
- All data-access modules (`youtube-tokens-db.ts`, `playlist-db.ts`, `jukebox-status-db.ts`, `auth.ts`) are marked `import 'server-only'` and take an explicit `userId: number` — no ambient "current user" lookup, no client/server SDK split. Vitest doesn't set the `react-server` export condition, so `server-only` is stubbed globally in `tests/setup.ts` (`vi.mock('server-only', () => ({}))`).
- Local dev database: `docker-compose.yml` runs Postgres on `localhost:5433` (user/pass/db all `jukebox`/`jukebox`/`yt_jukebox`). Migrations live in `drizzle/`.

### Mock fallback pattern

Throughout `src/lib/youtube.ts`, when YouTube API credentials are absent, functions fall back to mock data (from `placeholder-images.json`) rather than throwing. This allows the app to run without real API credentials. `searchVideos()` tries, in order: the active jukebox host's OAuth token → the public `YOUTUBE_API_KEY` → mock results.

### Key API routes

| Route | Purpose |
|---|---|
| `GET /api/youtube/search` | Public video search using `YOUTUBE_API_KEY` (server key, not OAuth) |
| `POST /api/youtube/add-to-playlist-guest` | Guest adds song; fetches host tokens server-side |
| `GET /api/jukebox/status` | Returns public jukebox state |
| `GET /api/playlist` | Returns current queue for the host's player |

OAuth code exchange and token refresh are no longer separate API routes — they're plain server-side functions (`handleOAuthCallback` in `youtube.ts`, `refreshAccessToken` in `youtube-tokens-db.ts`) called directly from the `/host` server component and other server-only code, since there's no client/server boundary to cross anymore.

## Environment variables

Copy `env.template` to `.env.local`. Requires `DATABASE_URL` (defaults to the docker-compose Postgres). The app can run without YouTube credentials (mock mode), but real search requires `YOUTUBE_API_KEY` and real OAuth requires `NEXT_PUBLIC_YOUTUBE_CLIENT_ID` + `YOUTUBE_CLIENT_SECRET`.

The `NEXT_PUBLIC_YOUTUBE_REDIRECT_URI` must exactly match an authorized redirect URI in Google Cloud Console. In development: `http://localhost:9002/host`.

## UI components

`src/components/ui/` contains shadcn/ui components — do not edit these directly. Custom application components are in `src/components/`.
