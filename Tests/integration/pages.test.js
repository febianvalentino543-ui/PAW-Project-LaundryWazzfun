import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const Pesanan = require('../../models/pesanan');
const { samplePesanan } = require('../fixtures/pesanan');
const app = require('../setup/testApp');

// Alur yang diuji: request halaman -> route -> model Pesanan -> render EJS -> HTML

describe('Halaman web & status server Wazzfun', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('GET / menampilkan halaman beranda', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Wazzfun Laundry');
  });

  it('GET /pegawai menampilkan daftar pesanan dari database', async () => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);

    const res = await request(app).get('/pegawai');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Budi Santoso');
    expect(res.text).toContain('Siti Aminah');
  });

  it('GET /pegawai tetap tampil (tanpa pesanan) jika database error', async () => {
    vi.spyOn(Pesanan, 'findAll').mockRejectedValue(new Error('DB mati'));

    const res = await request(app).get('/pegawai');

    expect(res.status).toBe(200);
    expect(res.text).not.toContain('Budi Santoso');
  });

  it('GET /owner menampilkan total pesanan dari database', async () => {
    vi.spyOn(Pesanan, 'count').mockResolvedValue(42);

    const res = await request(app).get('/owner');

    expect(res.status).toBe(200);
    expect(res.text).toContain('42');
  });

  it('GET /owner tetap tampil jika database error', async () => {
    vi.spyOn(Pesanan, 'count').mockRejectedValue(new Error('DB mati'));

    const res = await request(app).get('/owner');

    expect(res.status).toBe(200);
  });

  it('GET /api/status mengembalikan status server', async () => {
    const res = await request(app).get('/api/status');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', aplikasi: 'Wazzfun Laundry' });
  });
});
