import { afterEach, vi } from 'vitest';

// Diset di level atas (bukan di beforeAll) supaya sudah aktif
// sebelum file aplikasi di-require oleh test.
process.env.NODE_ENV = 'test';
// API key palsu: Gemini selalu di-mock, jadi tidak pernah benar-benar dipanggil
process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'test-api-key';

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});
