import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const sequelize = require('../../config/database');
const Pesanan = require('../../models/pesanan');
const StatusLog = require('../../models/statusLog');
const NotifLog = require('../../models/notifLog');
const telegramService = require('../../services/telegram.service');
const { samplePesanan, validPayload } = require('../fixtures/pesanan');
const { loginAs } = require('../setup/auth');
const app = require('../setup/testApp');

// Alur yang diuji: HTTP request -> routes/index.js -> middleware auth -> laundryController -> model.
// Model Pesanan/StatusLog dan transaksi di-mock dengan vi.spyOn, jadi PostgreSQL asli tidak disentuh.
// GET/PATCH butuh role pegawai/owner, DELETE butuh owner, POST tetap publik (pelanggan).

describe('API /api/pesanan (Wazzfun Laundry)', () => {
  let logCreate;
  let notifCreate;

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(sequelize, 'transaction').mockImplementation(async (fn) => fn({}));
    logCreate = vi.spyOn(StatusLog, 'create').mockResolvedValue({});
    notifCreate = vi.spyOn(NotifLog, 'create').mockResolvedValue({});
  });

  describe('GET', () => {
    it('GET /api/pesanan mengembalikan semua pesanan (pegawai)', async () => {
      vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/api/pesanan');

      expect(res.status).toBe(200);
      expect(res.body.sukses).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].customerName).toBe('Budi Santoso');
    });

    it('GET /api/pesanan?notif=1 melampirkan status notifikasi terakhir per pesanan', async () => {
      vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      vi.spyOn(NotifLog, 'findAll').mockResolvedValue([
        { pesananId: 1, status: 'terkirim', nomor: '6281234567890', alasanGagal: null },
        { pesananId: 1, status: 'gagal', nomor: '6281234567890', alasanGagal: 'token salah' }
      ]);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/api/pesanan?notif=1');

      expect(res.status).toBe(200);
      expect(res.body.data[0].notifTerakhir.status).toBe('terkirim');
      expect(res.body.data[1].notifTerakhir).toBeNull();
    });

    it('GET /api/pesanan/:id mengembalikan detail pesanan (pegawai)', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(samplePesanan[1]);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/api/pesanan/2');

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('Siap Diambil');
    });

    it('GET /api/pesanan/:id mengembalikan 404 jika tidak ada', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/api/pesanan/99');

      expect(res.status).toBe(404);
      expect(res.body.sukses).toBe(false);
    });

    it('mengembalikan 500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findAll').mockRejectedValue(new Error('koneksi putus'));
      const agent = await loginAs('pegawai', vi);

      const res = await agent.get('/api/pesanan');

      expect(res.status).toBe(500);
      expect(res.body.sukses).toBe(false);
    });
  });

  describe('POST /api/pesanan (publik)', () => {
    it('membuat pesanan baru (201) tanpa login, status Menunggu Timbang, WA 62xxx', async () => {
      vi.spyOn(Pesanan, 'create').mockImplementation(async (data) => ({ id: 3, ...data }));

      const res = await request(app).post('/api/pesanan').send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({
        id: 3,
        customerName: 'Andi Wijaya',
        phone: '6285712344321',
        kodePaket: 'REG_SETRIKA',
        status: 'Menunggu Timbang',
        totalHarga: null,
        beratKg: null,
      });
      expect(logCreate).toHaveBeenCalledTimes(1);
    });

    it('mengabaikan totalHarga/beratKg/status kiriman client', async () => {
      const create = vi.spyOn(Pesanan, 'create').mockImplementation(async (data) => ({ id: 4, ...data }));

      const res = await request(app)
        .post('/api/pesanan')
        .send({ ...validPayload, totalHarga: 1000, beratKg: 9, status: 'Siap Diambil' });

      expect(res.status).toBe(201);
      expect(create.mock.calls[0][0]).toMatchObject({ totalHarga: null, beratKg: null, status: 'Menunggu Timbang' });
    });

    it('menolak nomor WA tidak valid (400) dan tidak menyimpan ke database', async () => {
      const create = vi.spyOn(Pesanan, 'create');

      const res = await request(app)
        .post('/api/pesanan')
        .send({ ...validPayload, phone: '0812' });

      expect(res.status).toBe(400);
      expect(res.body.pesan).toContain('Nomor WhatsApp');
      expect(create).not.toHaveBeenCalled();
    });

    it('menolak kodePaket di luar katalog (400)', async () => {
      const create = vi.spyOn(Pesanan, 'create');

      const res = await request(app)
        .post('/api/pesanan')
        .send({ ...validPayload, kodePaket: 'Cuci Satuan Premium' });

      expect(res.status).toBe(400);
      expect(res.body.pesan).toContain('Paket tidak dikenal');
      expect(create).not.toHaveBeenCalled();
    });

    it('tetap 201 walau notifikasi Telegram gagal', async () => {
      vi.spyOn(Pesanan, 'create').mockImplementation(async (data) => ({ id: 5, ...data }));
      vi.spyOn(telegramService, 'notifyAdmin').mockRejectedValue(new Error('bot down'));

      const res = await request(app).post('/api/pesanan').send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.data.id).toBe(5);
    });
  });

  describe('PATCH /api/pesanan/:id/timbang', () => {
    it('pegawai menimbang: total dihitung server, status Diterima', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({
        id: 3,
        kodePaket: 'REG_LIPAT',
        status: 'Menunggu Timbang',
        customerName: 'Andi Wijaya',
        phone: '6285712344321'
      });
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.patch('/api/pesanan/3/timbang').send({ beratKg: 3.5, totalHarga: 1 });

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ id: 3, beratKg: 3.5, totalHarga: 24500, status: 'Diterima', ditimbangOleh: 2 });
      expect(res.body.data.estimasiSelesai).toBeTruthy();
      expect(notifCreate).toHaveBeenCalledWith(expect.objectContaining({
        pesananId: 3,
        status: 'terkirim'
      }));
    });

    it('422 jika pesanan sudah ditimbang', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, kodePaket: 'REG_SETRIKA', status: 'Sedang Dicuci' });
      const agent = await loginAs('pegawai', vi);

      const res = await agent.patch('/api/pesanan/1/timbang').send({ beratKg: 2 });

      expect(res.status).toBe(422);
      expect(res.body.sukses).toBe(false);
    });

    it('tamu tanpa login ditolak 401', async () => {
      const res = await request(app).patch('/api/pesanan/1/timbang').send({ beratKg: 2 });
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/pesanan/:id/status', () => {
    it('pegawai memajukan status satu langkah (200) dan StatusLog tercatat', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, kodePaket: 'REG_SETRIKA', status: 'Sedang Dicuci' });
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const agent = await loginAs('pegawai', vi);

      const res = await agent.patch('/api/pesanan/1/status').send({ status: 'Sedang Disetrika' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('Sedang Disetrika');
      expect(logCreate).toHaveBeenCalledWith(
        expect.objectContaining({ pesananId: 1, dari: 'Sedang Dicuci', ke: 'Sedang Disetrika', userId: 2 }),
        expect.anything()
      );
    });

    it('mencatat notifikasi untuk setiap perubahan ke Siap Diambil (termasuk setelah koreksi owner)', async () => {
      const pesananSiap = {
        id: 2,
        kodePaket: 'EXP_LIPAT',
        status: 'Sedang Dicuci',
        customerName: 'Siti Aminah',
        phone: '6281987654321',
        totalHarga: 35000
      };
      vi.spyOn(Pesanan, 'findByPk')
        .mockResolvedValueOnce(pesananSiap)
        .mockResolvedValueOnce(pesananSiap);
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const agent = await loginAs('owner', vi);

      const pertama = await agent.patch('/api/pesanan/2/status').send({ status: 'Siap Diambil' });
      const kedua = await agent.patch('/api/pesanan/2/status').send({ status: 'Siap Diambil' });

      expect(pertama.status).toBe(200);
      expect(kedua.status).toBe(200);
      expect(notifCreate).toHaveBeenCalledTimes(2);
      expect(notifCreate.mock.calls[0][0]).toMatchObject({ pesananId: 2, status: 'terkirim' });
      expect(notifCreate.mock.calls[1][0]).toMatchObject({ pesananId: 2, status: 'terkirim' });
    });

    it('paket lipat ke Sedang Disetrika ditolak 422 dengan pesan khusus', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 2, kodePaket: 'EXP_LIPAT', status: 'Sedang Dicuci' });
      const update = vi.spyOn(Pesanan, 'update');
      const agent = await loginAs('owner', vi);

      const res = await agent.patch('/api/pesanan/2/status').send({ status: 'Sedang Disetrika' });

      expect(res.status).toBe(422);
      expect(res.body.pesan).toBe('Pelanggan ini memilih Cuci Lipat, tidak ada proses setrika.');
      expect(update).not.toHaveBeenCalled();
    });

    it('lompat langkah ditolak 422', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, kodePaket: 'REG_SETRIKA', status: 'Diterima' });
      const agent = await loginAs('pegawai', vi);

      const res = await agent.patch('/api/pesanan/1/status').send({ status: 'Siap Diambil' });

      expect(res.status).toBe(422);
    });

    it('PUT lama sudah tidak tersedia (404)', async () => {
      const agent = await loginAs('pegawai', vi);
      const res = await agent.put('/api/pesanan/1/status').send({ status: 'Sedang Dicuci' });
      expect(res.status).toBe(404);
    });

    it('tamu tanpa login ditolak 401', async () => {
      const res = await request(app).patch('/api/pesanan/1/status').send({ status: 'Sedang Dicuci' });
      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/pesanan/:id', () => {
    it('owner menghapus pesanan (200)', async () => {
      const destroy = vi.fn().mockResolvedValue();
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, destroy });
      const agent = await loginAs('owner', vi);

      const res = await agent.delete('/api/pesanan/1');

      expect(res.status).toBe(200);
      expect(destroy).toHaveBeenCalled();
    });

    it('pegawai ditolak 403', async () => {
      const findByPk = vi.spyOn(Pesanan, 'findByPk');
      const agent = await loginAs('pegawai', vi);

      const res = await agent.delete('/api/pesanan/1');

      expect(res.status).toBe(403);
      expect(findByPk).not.toHaveBeenCalled();
    });
  });
});
