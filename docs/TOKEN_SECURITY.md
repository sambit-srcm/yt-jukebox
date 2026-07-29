# Token Security Architecture

## Problem Statement

A jukebox has two very different classes of user:

- The **host**, who owns a YouTube account and a playlist.
- **Guests**, who are anonymous and untrusted — anyone who scans the QR code.

Guests need to add songs to the host's playlist, which requires the host's
YouTube OAuth credentials. Those credentials must never be reachable by a
guest, or anyone at the party could take full control of the host's YouTube
account.

## Design

**Guests never receive, and can never read, a YouTube token.** Every call that
needs one runs server-side.

### Where things are stored

All state lives in Postgres, accessed through Drizzle (`src/db/schema.ts`):

| Table | Contents | Exposure |
|---|---|---|
| `users` | host email + bcrypt password hash | never sent to the client |
| `sessions` | opaque session token, user, expiry | token only ever in an `httpOnly` cookie |
| `youtube_auth` | access token, refresh token, expiry | **server-only, never serialized to any response** |
| `playlist_settings` | the host's selected playlist | host-only |
| `jukebox_status` | `isActive`, `selectedPlaylistId`, `hostUserId` | public — deliberately contains no secrets |

`jukebox_status` is the only table whose contents are exposed publicly (via
`GET /api/jukebox/status`). It holds no tokens by design, so exposing it is
safe.

### Enforcement

Every module that touches tokens starts with `import 'server-only'`
(`auth.ts`, `youtube.ts`, `youtube-tokens-db.ts`, `youtube-server.ts`,
`playlist-db.ts`, `jukebox-status-db.ts`, `db/index.ts`). If any of these is
ever imported into a client component, **the build fails** rather than silently
shipping credentials to the browser. This is a structural guarantee, not a
convention someone has to remember.

### The guest add-song flow

1. Guest POSTs `{ videoId, videoTitle }` to `/api/youtube/add-to-playlist-guest`.
   Note what the guest does *not* send: no token, no playlist ID, no host ID.
2. The route calls `getJukeboxStatusWithValidToken()` (`youtube-server.ts`),
   which reads `jukebox_status` to find the active host, then loads that host's
   token from `youtube_auth` and refreshes it if it's within 5 minutes of expiry.
3. The server calls YouTube's `playlistItems.insert` with the host's token.
4. The guest receives only a success flag or an error message.

Because the playlist and host are resolved server-side from `jukebox_status`, a
guest cannot target an arbitrary playlist or a different host by tampering with
the request body.

## Token lifecycle

- **Obtained**: `handleOAuthCallback()` exchanges the OAuth code for tokens and
  writes them to `youtube_auth` (upsert, one row per host).
- **Refreshed**: `getValidAccessToken()` checks expiry against a 5-minute buffer
  and calls `refreshAccessToken()` when needed. If Google returns a rotated
  `refresh_token`, it is persisted; otherwise the existing one is kept.
- **Failure is non-fatal**: `getValidAccessToken()` and `refreshAccessToken()`
  never throw. On any failure (network error, revoked grant, missing
  credentials) they return `null`, and the UI degrades to "not connected"
  instead of returning a 500.
- **Cleared**: disconnecting or `logoutHost()` deletes the `youtube_auth` row,
  clears playlist settings, and calls `deactivateJukeboxIfHost()` so a stale
  `hostUserId` with no usable token can't linger and break guest requests.

## Host session security

- Passwords are hashed with bcrypt (cost 12). Plaintext is never stored.
- Sessions are opaque 32-byte random tokens (`crypto.randomBytes`), stored in
  Postgres and referenced by an `httpOnly`, `sameSite=lax` cookie that is
  `Secure` in production. The cookie carries no user data — only a lookup key —
  so it cannot be forged or decoded client-side.
- Login errors are deliberately identical for "unknown email" and "wrong
  password" so the form can't be used to enumerate accounts.
- Expired sessions are rejected *and* deleted on access.
- One active session per host: logging in elsewhere invalidates the previous
  session.

## OAuth CSRF protection

The consent URL carries `state=<userId>`, and the callback **verifies it against
the current session** before exchanging the code. Without this check, an
attacker could hand the host a link containing their own authorization code and
silently bind the attacker's YouTube account to the host's jukebox — sending
every guest's song to a playlist the attacker controls. A mismatch aborts the
exchange and shows an error.

## Known limitations

- **No rate limiting on login.** A determined attacker can brute-force the host
  password. Acceptable for a LAN/party deployment; add rate limiting before
  exposing this to the open internet with a weak password.
- **Tokens are stored unencrypted at rest.** They are protected by database
  access control, not by application-level encryption. Anyone with a database
  dump has the host's YouTube tokens — so treat backups accordingly.
