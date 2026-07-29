# Environment Setup Guide

This guide explains how to set up environment variables for the YouTube Jukebox application.

## Quick Setup

1. **Start the database:**
   ```bash
   docker-compose up -d
   ```

2. **Copy the template file:**
   ```bash
   cp env.template .env.local
   ```

3. **Apply migrations:**
   ```bash
   npm run db:migrate
   ```

4. **Edit `.env.local` with your actual values** (only `DATABASE_URL` is
   required — the app runs in mock mode without YouTube credentials)

5. **Create a host account** at `/login` using the "Create Account" tab.
   There are no default/hardcoded credentials.

## Environment Variables Explained

### Database (required)

```env
DATABASE_URL=postgres://jukebox:jukebox@localhost:5433/yt_jukebox
```

This default matches the Postgres service in `docker-compose.yml`. Point it at
any Postgres instance you like. TLS is negotiated automatically (`ssl: 'prefer'`),
so the same value shape works for local Docker and managed providers.

### YouTube API Configuration (Optional)
For real YouTube integration instead of mock authentication:

1. **Go to [Google Cloud Console](https://console.cloud.google.com/)**
2. **Create a new project or select existing one**
3. **Enable YouTube Data API v3**
4. **Create OAuth 2.0 credentials**
5. **Add authorized redirect URIs:**
   - `http://localhost:9002/host` (development)
   - `https://yourdomain.com/host` (production)

### YouTube Data API Key (for Public Search)

1. **Go to Google Cloud Console** → "APIs & Services" → "Credentials"
2. **Click "Create Credentials" → "API Key"**
3. **Copy the API key** and add it to your `.env.local` file
4. **Optional: Restrict the API key** to YouTube Data API v3 for security

```env
NEXT_PUBLIC_YOUTUBE_CLIENT_ID=your_youtube_client_id_here
YOUTUBE_CLIENT_SECRET=your_youtube_client_secret_here
NEXT_PUBLIC_YOUTUBE_REDIRECT_URI=http://localhost:9002/host

# YouTube Data API Key (for public search - no authentication required)
YOUTUBE_API_KEY=your_youtube_api_key_here
```

### Application Configuration
```env
NEXT_PUBLIC_APP_URL=http://localhost:9002
NODE_ENV=development
```

### Host Accounts
There are no credentials in environment variables. Host accounts are rows in
the `users` table with bcrypt-hashed passwords — create one through the
"Create Account" tab at `/login`.

## Development vs Production

### Development (.env.local)
- Use `http://localhost:9002` for URLs
- Set `NODE_ENV=development`
- Use test YouTube API credentials

### Production (.env)
- Use your actual domain for URLs
- Set `NODE_ENV=production`
- Use production YouTube API credentials
- Ensure all `NEXT_PUBLIC_` variables are set correctly

## Security Notes

- **Never commit `.env.local` or `.env` files to git**
- **Keep `YOUTUBE_CLIENT_SECRET` secure** (server-side only)
- **Use different credentials for development and production**
- **Rotate API keys regularly**

## Troubleshooting

### Database / Login Issues
- Ensure the Postgres container is running (`docker ps`)
- Confirm `DATABASE_URL` matches the port in `docker-compose.yml` (5433 by default)
- Run `npm run db:migrate` if tables are missing
- No account yet? Create one via the "Create Account" tab at `/login`

### YouTube API Issues
- Ensure YouTube Data API v3 is enabled
- Check OAuth 2.0 credentials are properly configured
- Verify redirect URIs match exactly

### Environment Variables Not Loading
- Restart the development server after changing `.env.local`
- Ensure variable names start with `NEXT_PUBLIC_` for client-side access
- Check for typos in variable names

