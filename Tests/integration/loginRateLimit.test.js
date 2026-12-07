import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const app = require('../setup/testApp');
const { mockUserModel } = require('../setup/auth');

// Rate limit diuji di file terpisah agar instance app + limiter masih segar
// (tidak terakumulasi dengan test login lain).
describe('Rate limit POST /login (maks 5 percobaan gagal / 10 menit per IP)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockUserModel(vi);
  });

  it('5 percobaan gagal diizinkan, percobaan ke-6 diblokir dengan 429', async () => {
    const kirimGagal = () =>
      request(app)
        .post('/login')
        .type('form')
        .send({ tab: 'pegawai', pegawaiId: 2, pin: '9999' });

    for (let i = 1; i <= 5; i += 1) {
      const res = await kirimGagal();
      expect(res.status, `percobaan ke-${i} seharusnya 400`).toBe(400);
    }

    const resKeenam = await kirimGagal();
    expect(resKeenam.status).toBe(429);
    expect(resKeenam.text).toContain('Terlalu banyak percobaan login');
  });
});