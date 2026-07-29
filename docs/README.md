# TubeQueue Documentation

Technical documentation for the YouTube Jukebox application.

> **Architecture note:** TubeQueue originally ran on Firebase (Firestore + Firebase
> Auth). It now uses **Postgres via Drizzle ORM** with a custom cookie-session
> auth system. Anything referring to Firestore is out of date — see
> [TOKEN_SECURITY.md](./TOKEN_SECURITY.md) and the [ARCHITECTURE.md](./ARCHITECTURE.md) for the
> current design.

## 📚 Documentation Index

### Getting Started
- **[ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)** — database setup and environment variables
- **[setup-youtube-api.md](./setup-youtube-api.md)** — enabling real YouTube search

### Architecture & Security
- **[TOKEN_SECURITY.md](./TOKEN_SECURITY.md)** — how host OAuth tokens are kept away from guests, session security, and the OAuth CSRF check
- **[blueprint.md](./blueprint.md)** — original project design sketch (historical)

### Authentication
- **[YOUTUBE_AUTH_STATUS.md](./YOUTUBE_AUTH_STATUS.md)** — YouTube OAuth implementation details

---

## 🎯 Quick Links by Task

### "I want to set up the project"
1. Start the database and configure env vars: [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)
2. Enable real YouTube search: [setup-youtube-api.md](./setup-youtube-api.md)
3. Create a host account via the "Create Account" tab at `/login`

### "I want to understand how authentication works"
1. [TOKEN_SECURITY.md](./TOKEN_SECURITY.md) — session and token model
2. [YOUTUBE_AUTH_STATUS.md](./YOUTUBE_AUTH_STATUS.md) — the OAuth flow

### "I want to understand the architecture"
1. [ARCHITECTURE.md](./ARCHITECTURE.md) — current architecture overview
2. [TOKEN_SECURITY.md](./TOKEN_SECURITY.md) — security model and data layout
3. `src/db/schema.ts` — the actual database schema

---

## 🚀 Deployment

`render.yaml` in the repo root is a Render Blueprint that provisions the web
service and a Postgres database together, runs migrations during build, and
expects the YouTube secrets to be set in the Render dashboard.

1. Configure environment variables: [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md)
2. Set up YouTube API credentials: [setup-youtube-api.md](./setup-youtube-api.md)
3. Add your deployed callback URL (`https://<your-app>/host`) to the authorized
   redirect URIs in Google Cloud Console

---

## 📝 Contributing

When adding new documentation:
1. Place all documentation in this `/docs` folder
2. Update this README.md to include links to new docs
3. Use clear, descriptive filenames
4. Include code examples where applicable
5. Keep documentation up-to-date with code changes
