import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const Pesanan = require('../../models/pesanan');
const { samplePesanan, validPayload } = require('../fixtures/pesanan');
const app = require('../setup/testApp');

// Alur yang diuji: HTTP request -> routes/index.js -> laundryController -> model Pesanan -> HTTP response
// Model Pesanan di-mock dengan vi.spyOn, jadi PostgreSQL asli tidak disentuh.

describe('API CRUD /api/pesanan (Wazzfun Laundry)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('GET /api/pesanan mengembalikan semua pesanan', async () => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);

    const res = await request(app).get('/api/pesanan');

    expect(res.status).toBe(200);
    expect(res.body.sukses).toBe(true);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].customerName).toBe('Budi Santoso');
  });

  it('GET /api/pesanan/:id mengembalikan detail pesanan', async () => {
    vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(samplePesanan[1]);

    const res = await request(app).get('/api/pesanan/2');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Siap Diambil');
  });

  it('GET /api/pesanan/:id mengembalikan 404 jika tidak ada', async () => {
    vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);

    const res = await request(app).get('/api/pesanan/99');

    expect(res.status).toBe(404);
    expect(res.body.sukses).toBe(false);
  });

  it('POST /api/pesanan membuat pesanan baru (201)', async () => {
    vi.spyOn(Pesanan, 'create').mockImplementation(async (data) => ({ id: 3, ...data }));

    const res = await request(app).post('/api/pesanan').send(validPayload);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 3, customerName: 'Andi Wijaya', status: 'Diterima' });
  });

  it('POST /api/pesanan menolak data tidak valid (400) dan tidak menyimpan ke database', async () => {
    const create = vi.spyOn(Pesanan, 'create');

    const res = await request(app)
      .post('/api/pesanan')
      .send({ ...validPayload, phone: '0812' });

    expect(res.status).toBe(400);
    expect(res.body.pesan).toContain('Nomor WhatsApp');
    expect(create).not.toHaveBeenCalled();
  });

  it('PUT /api/pesanan/:id/status memperbarui status', async () => {
    const pesanan = { id: 1, status: 'Diterima', save: vi.fn().mockResolvedValue() };
    vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesanan);

    const res = await request(app).put('/api/pesanan/1/status').send({ status: 'Siap Diambil' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Siap Diambil');
    expect(pesanan.save).toHaveBeenCalled();
  });

  it('DELETE /api/pesanan/:id menghapus pesanan', async () => {
    const destroy = vi.fn().mockResolvedValue();
    vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, destroy });

    const res = await request(app).delete('/api/pesanan/1');

    expect(res.status).toBe(200);
    expect(destroy).toHaveBeenCalled();
  });

  it('mengembalikan 500 jika database error', async () => {
    vi.spyOn(Pesanan, 'findAll').mockRejectedValue(new Error('koneksi putus'));

    const res = await request(app).get('/api/pesanan');

    expect(res.status).toBe(500);
    expect(res.body.sukses).toBe(false);
  });
});
