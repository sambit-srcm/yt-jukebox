// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mockUser } from '../fixtures';

// vi.hoisted so these exist when the mock factories run
const { mockSelectWhere, mockInsertReturning, mockDeleteWhere, mockCookieStore } = vi.hoisted(() => ({
  mockSelectWhere: vi.fn(),
  mockInsertReturning: vi.fn(),
  mockDeleteWhere: vi.fn().mockResolvedValue(undefined),
  mockCookieStore: {
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => mockCookieStore),
}));

vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: mockSelectWhere,
        innerJoin: () => ({ where: mockSelectWhere }),
      }),
    }),
    insert: () => ({
      values: () => ({
        returning: mockInsertReturning,
        onConflictDoUpdate: vi.fn().mockResolvedValue(undefined),
      }),
    }),
    delete: () => ({ where: mockDeleteWhere }),
  },
}));

import { hashPassword, verifyPassword, login, signup, logout, getCurrentUser } from '@/lib/auth';

const VALID_PASSWORD = 'correct-horse-battery';

describe('password hashing', () => {
  it('produces a bcrypt hash that does not contain the plaintext', async () => {
    const hash = await hashPassword(VALID_PASSWORD);
    expect(hash).not.toContain(VALID_PASSWORD);
    expect(hash.startsWith('$2')).toBe(true);
  });

  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await hashPassword(VALID_PASSWORD);
    await expect(verifyPassword(VALID_PASSWORD, hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('produces different hashes for the same password (salted)', async () => {
    const a = await hashPassword(VALID_PASSWORD);
    const b = await hashPassword(VALID_PASSWORD);
    expect(a).not.toBe(b);
  });
});

describe('login()', () => {
  beforeEach(() => {
    mockSelectWhere.mockReset();
    mockCookieStore.set.mockClear();
  });

  it('rejects an unknown email without setting a session cookie', async () => {
    mockSelectWhere.mockResolvedValue([]);

    await expect(login('nobody@test.com', VALID_PASSWORD)).rejects.toThrow(/invalid email or password/i);
    expect(mockCookieStore.set).not.toHaveBeenCalled();
  });

  it('rejects a wrong password without setting a session cookie', async () => {
    const passwordHash = await hashPassword(VALID_PASSWORD);
    mockSelectWhere.mockResolvedValue([{ id: 1, email: 'host@test.com', passwordHash }]);

    await expect(login('host@test.com', 'not-the-password')).rejects.toThrow(/invalid email or password/i);
    expect(mockCookieStore.set).not.toHaveBeenCalled();
  });

  it('does not reveal whether the email exists (same error either way)', async () => {
    const passwordHash = await hashPassword(VALID_PASSWORD);

    mockSelectWhere.mockResolvedValue([]);
    const unknownEmailError = await login('nobody@test.com', VALID_PASSWORD).catch(e => e.message);

    mockSelectWhere.mockResolvedValue([{ id: 1, email: 'host@test.com', passwordHash }]);
    const wrongPasswordError = await login('host@test.com', 'nope').catch(e => e.message);

    expect(unknownEmailError).toBe(wrongPasswordError);
  });

  it('sets an httpOnly session cookie on success', async () => {
    const passwordHash = await hashPassword(VALID_PASSWORD);
    mockSelectWhere.mockResolvedValue([{ id: mockUser.id, email: mockUser.email, passwordHash }]);

    const result = await login(mockUser.email, VALID_PASSWORD);

    expect(result).toEqual({ id: mockUser.id, email: mockUser.email });
    expect(mockCookieStore.set).toHaveBeenCalledWith(
      'session_token',
      expect.any(String),
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/' })
    );
  });

  it('normalizes email case and surrounding whitespace', async () => {
    const passwordHash = await hashPassword(VALID_PASSWORD);
    mockSelectWhere.mockResolvedValue([{ id: 1, email: 'host@test.com', passwordHash }]);

    await expect(login('  HOST@Test.com  ', VALID_PASSWORD)).resolves.toMatchObject({ id: 1 });
  });

  it('issues a session token with sufficient entropy', async () => {
    const passwordHash = await hashPassword(VALID_PASSWORD);
    mockSelectWhere.mockResolvedValue([{ id: 1, email: 'host@test.com', passwordHash }]);

    await login('host@test.com', VALID_PASSWORD);

    const [, token] = mockCookieStore.set.mock.calls[0];
    // 32 random bytes rendered as hex
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('signup()', () => {
  beforeEach(() => {
    mockSelectWhere.mockReset();
    mockInsertReturning.mockReset();
    mockCookieStore.set.mockClear();
  });

  it('refuses to create a duplicate account', async () => {
    mockSelectWhere.mockResolvedValue([{ id: 1, email: 'host@test.com' }]);

    await expect(signup('host@test.com', VALID_PASSWORD)).rejects.toThrow(/already exists/i);
    expect(mockInsertReturning).not.toHaveBeenCalled();
    expect(mockCookieStore.set).not.toHaveBeenCalled();
  });

  it('creates the account and starts a session', async () => {
    mockSelectWhere.mockResolvedValue([]);
    mockInsertReturning.mockResolvedValue([{ id: 7, email: 'new@test.com' }]);

    const result = await signup('new@test.com', VALID_PASSWORD);

    expect(result).toEqual({ id: 7, email: 'new@test.com' });
    expect(mockCookieStore.set).toHaveBeenCalled();
  });
});

describe('getCurrentUser()', () => {
  beforeEach(() => {
    mockSelectWhere.mockReset();
    mockDeleteWhere.mockClear();
    mockCookieStore.get.mockReset();
  });

  it('returns null when no session cookie is present', async () => {
    mockCookieStore.get.mockReturnValue(undefined);

    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it('returns null when the session token is unknown', async () => {
    mockCookieStore.get.mockReturnValue({ value: 'bogus-token' });
    mockSelectWhere.mockResolvedValue([]);

    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it('returns the user for a valid, unexpired session', async () => {
    mockCookieStore.get.mockReturnValue({ value: 'good-token' });
    mockSelectWhere.mockResolvedValue([
      { id: mockUser.id, email: mockUser.email, expiresAt: new Date(Date.now() + 60_000) },
    ]);

    await expect(getCurrentUser()).resolves.toEqual({ id: mockUser.id, email: mockUser.email });
  });

  it('rejects an expired session and reaps the row', async () => {
    mockCookieStore.get.mockReturnValue({ value: 'stale-token' });
    mockSelectWhere.mockResolvedValue([
      { id: mockUser.id, email: mockUser.email, expiresAt: new Date(Date.now() - 1000) },
    ]);

    await expect(getCurrentUser()).resolves.toBeNull();
    expect(mockDeleteWhere).toHaveBeenCalled();
  });
});

describe('logout()', () => {
  beforeEach(() => {
    mockDeleteWhere.mockClear();
    mockCookieStore.get.mockReset();
    mockCookieStore.delete.mockClear();
  });

  it('deletes the session row and clears the cookie', async () => {
    mockCookieStore.get.mockReturnValue({ value: 'active-token' });

    await logout();

    expect(mockDeleteWhere).toHaveBeenCalled();
    expect(mockCookieStore.delete).toHaveBeenCalledWith('session_token');
  });

  it('still clears the cookie when no session token is present', async () => {
    mockCookieStore.get.mockReturnValue(undefined);

    await logout();

    expect(mockDeleteWhere).not.toHaveBeenCalled();
    expect(mockCookieStore.delete).toHaveBeenCalledWith('session_token');
  });
});
