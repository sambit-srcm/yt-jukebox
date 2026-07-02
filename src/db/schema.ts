import { pgTable, serial, integer, text, boolean, bigint, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const youtubeAuth = pgTable('youtube_auth', {
  userId: integer('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token').notNull(),
  refreshToken: text('refresh_token').notNull(),
  expiryDate: bigint('expiry_date', { mode: 'number' }).notNull(),
  scope: text('scope').notNull().default(''),
  tokenType: text('token_type').notNull().default('Bearer'),
  lastUpdated: bigint('last_updated', { mode: 'number' }).notNull(),
});

export const playlistSettings = pgTable('playlist_settings', {
  userId: integer('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  selectedPlaylistId: text('selected_playlist_id'),
  lastUpdated: bigint('last_updated', { mode: 'number' }).notNull(),
});

// Singleton row (id is always 1) holding the public jukebox state.
export const jukeboxStatus = pgTable('jukebox_status', {
  id: integer('id').primaryKey().default(1),
  isActive: boolean('is_active').notNull().default(false),
  selectedPlaylistId: text('selected_playlist_id'),
  hostUserId: integer('host_user_id').references(() => users.id, { onDelete: 'set null' }),
  lastUpdated: bigint('last_updated', { mode: 'number' }).notNull(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (table) => ({
  userIdIdx: uniqueIndex('sessions_user_id_idx').on(table.userId),
}));
