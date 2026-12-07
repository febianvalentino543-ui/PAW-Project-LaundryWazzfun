import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const Pesanan = require('../../models/pesanan');
const { samplePesanan } = require('../fixtures/pesanan');
const { loginAs } = require('../setup/auth');
const app = require('../setup/testApp');

// Alur yang diuji: request halaman -> routes -> controller -> model -> render EJS.
// Halaman /pegawai dan /owner kini butuh login (Fase 2), jadi test memakai agent
// yang sudah login sesuai role.

describe('Halaman web & status server Wazzfun', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('GET / menampilkan halaman beranda (publik)', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Wazzfun Laundry');
  });

  it('GET /pegawai menampilkan daftar pesanan dari database (sebagai pegawai)', async () => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
    const agent = await loginAs('pegawai', vi);

    const res = await agent.get('/pegawai');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Budi Santoso');
    expect(res.text).toContain('Siti Aminah');
    // Nama paket dari katalog, alur status dari statusFlow, toast terpasang, tanpa alert()
    expect(res.text).toContain('Reguler Cuci Setrika');
    expect(res.text).toContain('"REG_LIPAT":["Menunggu Timbang","Diterima","Sedang Dicuci","Siap Diambil"]');
    expect(res.text).toContain('id="toastRegion"');
    expect(res.text).not.toContain('alert(');
    expect(res.text).toContain('Notifikasi WhatsApp');
    expect(res.text).toContain('/api/pesanan?notif=1');
    expect(res.text).not.toContain("method: 'PUT'");
  });

  it('GET / berisi form pesanan dengan pilihan kodePaket, tanpa input harga/berat dan tanpa alert()', async () => {
    const res = await request(app).get('/');

    expect(res.text).toContain('name="kodePaket"');
    ['REG_LIPAT', 'REG_SETRIKA', 'EXP_LIPAT', 'EXP_SETRIKA'].forEach((kode) =>
      expect(res.text).toContain(`value="${kode}"`)
    );
    expect(res.text).not.toContain('totalHarga');
    expect(res.text).not.toContain('weightQty');
    expect(res.text).not.toContain('alert(');
    expect(res.text).toContain('id="toastRegion"');
  });

  it('GET /pegawai tetap tampil (tanpa pesanan) jika database error', async () => {
    vi.spyOn(Pesanan, 'findAll').mockRejectedValue(new Error('DB mati'));
    const agent = await loginAs('pegawai', vi);

    const res = await agent.get('/pegawai');

    expect(res.status).toBe(200);
    expect(res.text).not.toContain('Budi Santoso');
  });

  it('GET /pegawai oleh tamu diarahkan ke login', async () => {
    const res = await request(app).get('/pegawai');

    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('/login');
  });

  it('GET /design-preview menampilkan halaman fondasi desain', async () => {
    const res = await request(app).get('/design-preview');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Fondasi desain Wazzfun Laundry');
    expect(res.text).toContain('id="toastRegion"');
  });

  it('GET /api/status mengembalikan status server', async () => {
    const res = await request(app).get('/api/status');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', aplikasi: 'Wazzfun Laundry' });
  });
});