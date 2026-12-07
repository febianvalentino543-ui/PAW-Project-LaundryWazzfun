import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const Pesanan = require('../../models/pesanan');
const User = require('../../models/user');
const app = require('../setup/testApp');
const { loginAs, mockUserModel, USER_FIXTURES } = require('../setup/auth');
const { samplePesanan } = require('../fixtures/pesanan');

describe('Fase 2: Autentikasi dan Otorisasi (Wazzfun Laundry)', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  describe('1. Halaman Publik & Tamu', () => {
    it('GET / dapat diakses tamu tanpa login', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Wazzfun Laundry');
    });

    it('GET /pegawai oleh tamu (belum login) redirect ke /login?next=%2Fpegawai', async () => {
      mockUserModel(vi);
      const res = await request(app).get('/pegawai');
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/login');
      expect(res.headers.location).toContain('next=%2Fpegawai');
    });

    it('GET /owner oleh tamu (belum login) redirect ke /login?next=%2Fowner', async () => {
      mockUserModel(vi);
      const res = await request(app).get('/owner');
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/login');
      expect(res.headers.location).toContain('next=%2Fowner');
    });
  });

  describe('2. Login Halaman /login & API Error', () => {
    it('GET /login merender halaman login dengan tab', async () => {
      mockUserModel(vi);
      const res = await request(app).get('/login');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Masuk Staf Wazzfun');
      expect(res.text).toContain('Siti Rahma');
    });

    it('POST /login pegawai dengan PIN salah mengembalikan 400 & pesan error', async () => {
      mockUserModel(vi);
      const res = await request(app)
        .post('/login')
        .type('form')
        .send({ tab: 'pegawai', pegawaiId: 2, pin: '9999' });

      expect(res.status).toBe(400);
      expect(res.text).toContain('PIN salah');
    });

    it('POST /login owner dengan password salah mengembalikan 400 & pesan error', async () => {
      mockUserModel(vi);
      const res = await request(app)
        .post('/login')
        .type('form')
        .send({ tab: 'owner', username: 'umuh', password: 'salahpassword' });

      expect(res.status).toBe(400);
      expect(res.text).toContain('Username atau password owner salah');
    });
  });

  describe('3. Hak Akses Pegawai', () => {
    it('pegawai dapat membuka /pegawai', async () => {
      vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/pegawai');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Portal Pegawai');
    });

    it('pegawai yang membuka /owner ditolak dengan halaman 403 bergaya brand', async () => {
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/owner');
      expect(res.status).toBe(403);
      expect(res.text).toContain('Halaman ini khusus Owner');
    });

    it('pegawai dapat mengakses GET /api/pesanan', async () => {
      vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/api/pesanan');
      expect(res.status).toBe(200);
      expect(res.body.sukses).toBe(true);
    });

    it('pegawai dapat memperbarui status pesanan (PATCH /api/pesanan/:id/status)', async () => {
      const sequelize = require('../../config/database');
      const StatusLog = require('../../models/statusLog');
      vi.spyOn(sequelize, 'transaction').mockImplementation(async (fn) => fn({}));
      vi.spyOn(StatusLog, 'create').mockResolvedValue({});
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, kodePaket: 'REG_LIPAT', status: 'Diterima' });
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.patch('/api/pesanan/1/status').send({ status: 'Sedang Dicuci' });
      expect(res.status).toBe(200);
      expect(res.body.sukses).toBe(true);
    });

    it('pegawai DITOLAK menghapus pesanan (DELETE /api/pesanan/:id) dengan 403 JSON', async () => {
      const agent = await loginAs('pegawai', vi);

      const res = await agent.delete('/api/pesanan/1');
      expect(res.status).toBe(403);
      expect(res.body.sukses).toBe(false);
      expect(res.body.pesan).toContain('Akses ditolak');
    });
  });

  describe('4. Hak Akses Owner', () => {
    it('owner dapat membuka /owner', async () => {
      vi.spyOn(Pesanan, 'count').mockResolvedValue(10);
      const agent = await loginAs('owner', vi);

      const res = await agent.get('/owner');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Dashboard Owner');
    });

    it('owner dapat membuka /pegawai', async () => {
      vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      const agent = await loginAs('owner', vi);

      const res = await agent.get('/pegawai');
      expect(res.status).toBe(200);
      expect(res.text).toContain('Portal Pegawai');
    });

    it('owner dapat menghapus pesanan (DELETE /api/pesanan/:id)', async () => {
      const destroy = vi.fn().mockResolvedValue();
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, destroy });
      const agent = await loginAs('owner', vi);

      const res = await agent.delete('/api/pesanan/1');
      expect(res.status).toBe(200);
      expect(res.body.sukses).toBe(true);
    });
  });

  describe('5. Sesi & Logout', () => {
    it('pegawai dapat membuka / lalu kembali ke /pegawai tanpa login ulang (session bertahan)', async () => {
      vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      const agent = await loginAs('pegawai', vi);

      // Buka beranda
      const resBeranda = await agent.get('/');
      expect(resBeranda.status).toBe(200);

      // Kembali ke /pegawai tanpa login ulang
      const resPegawai = await agent.get('/pegawai');
      expect(resPegawai.status).toBe(200);
      expect(resPegawai.text).toContain('Portal Pegawai');
    });

    it('POST /logout menghancurkan session dan mengarahkan ke /', async () => {
      const agent = await loginAs('pegawai', vi);

      const resLogout = await agent.post('/logout');
      expect(resLogout.status).toBe(302);
      expect(resLogout.headers.location).toBe('/');

      // Setelah logout, akses /pegawai ter-redirect ke /login
      const resPegawai = await agent.get('/pegawai');
      expect(resPegawai.status).toBe(302);
      expect(resPegawai.headers.location).toContain('/login');
    });
  });
});
