import { beforeAll, afterEach, vi } from 'vitest';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'wazzfun-test-secret';
});

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});