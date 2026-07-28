import '@testing-library/jest-dom';
import { vi, beforeAll, afterAll, afterEach } from 'vitest';
import { server } from './mocks/server';

// `server-only` throws unless the `react-server` export condition is set,
// which Vitest doesn't set by default. Stub it so server-only modules
// (db client, auth, youtube data-access) can be imported/mocked in tests.
vi.mock('server-only', () => ({}));

// Start MSW server before all tests, reset handlers between tests
beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Suppress console.log noise in test output; keep console.error visible
vi.spyOn(console, 'log').mockImplementation(() => {});

afterEach(() => {
  vi.clearAllMocks();
});
