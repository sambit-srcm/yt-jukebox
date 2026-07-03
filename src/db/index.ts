import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL || 'postgres://jukebox:jukebox@localhost:5433/yt_jukebox';

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

// 'prefer' negotiates TLS when the server offers it (Render, Neon, etc.)
// and falls back cleanly when it doesn't (local Docker Postgres) — avoids
// hardcoding an assumption tied to NODE_ENV, which `next build` always
// sets to 'production' regardless of which database is actually configured.
const client = globalForDb.pgClient ?? postgres(connectionString, {
  ssl: 'prefer',
});
if (process.env.NODE_ENV !== 'production') {
  globalForDb.pgClient = client;
}

export const db = drizzle(client, { schema });
