import { afterEach, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'test-api-key';

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});
