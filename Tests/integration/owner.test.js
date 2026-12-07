import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const bcrypt = require('bcrypt');

const Pesanan = require('../../models/pesanan');
const StatusLog = require('../../models/statusLog');
const ChatLog = require('../../models/chatLog');
const Eskalasi = require('../../models/eskalasi');
const User = require('../../models/user');
const { MODEL_NAME } = require('../../config/gemini');
const { loginAs, USER_FIXTURES } = require('../setup/auth');
const app = require('../setup/testApp');

const MENIT = 60 * 1000;
const JAM = 60 * MENIT;
const sekarang = new Date();
const waktuLalu = (ms) => new Date(sekarang.getTime() - ms).toISOString();

function siapkanData() {
  const pesanan = [
    {
      id: 1,
      customerName: 'Budi Santoso',
      phone: '6281234567890',
      kodePaket: 'REG_SETRIKA',
      status: 'Siap Diambil',
      totalHarga: 50000,
      createdAt: waktuLalu(2 * JAM),
      updatedAt: waktuLalu(30 * MENIT)
    },
    {
      id: 2,
      customerName: 'Siti Aminah',
      phone: '6289876543210',
      kodePaket: 'REG_LIPAT',
      status: 'Sedang Dicuci',
      totalHarga: 25000,
      createdAt: waktuLalu(1 * JAM),
      updatedAt: waktuLalu(20 * MENIT)
    }
  ];

  // Pesanan 1: pegawai merespons 30 detik setelah pesanan masuk (M-01 lolos),
  // lalu selesai 90 menit kemudian.
  const statusLog = [
    {
      id: 1,
      pesananId: 1,
      userId: 2,
      dari: 'Menunggu Timbang',
      ke: 'Diterima',
      createdAt: new Date(sekarang.getTime() - 2 * JAM + 30 * 1000).toISOString()
    },
    {
      id: 2,
      pesananId: 1,
      userId: 2,
      dari: 'Sedang Dicuci',
      ke: 'Siap Diambil',
      createdAt: new Date(sekarang.getTime() - 30 * MENIT).toISOString()
    }
  ];

  const chatLog = [
    {
      id: 1,
      sesiId: 'sesi-a',
      pesanUser: 'Status pesanan saya?',
      waktuResponsMs: 1000,
      model: MODEL_NAME,
      dijawab: true,
      dieskalasi: false,
      error: null,
      createdAt: waktuLalu(1 * JAM)
    },
    {
      id: 2,
      sesiId: 'sesi-a',
      pesanUser: 'Kemeja saya luntur',
      waktuResponsMs: 2000,
      model: `${MODEL_NAME}-cadangan`,
      dijawab: true,
      dieskalasi: true,
      error: null,
      createdAt: waktuLalu(50 * MENIT)
    },
    {
      id: 3,
      sesiId: 'sesi-b',
      pesanUser: 'Halo',
      waktuResponsMs: 3000,
      model: MODEL_NAME,
      dijawab: false,
      dieskalasi: false,
      error: 'Timeout',
      createdAt: waktuLalu(2 * JAM)
    }
  ];

  const eskalasi = [
    {
      id: 7,
      chatLogId: 2,
      pesananId: 1,
      pesanUser: 'Kemeja saya luntur setelah dicuci.',
      alasan: 'Komplain kerusakan',
      status: 'baru',
      ditanganiPada: null,
      createdAt: waktuLalu(45 * MENIT)
    }
  ];

  vi.spyOn(Pesanan, 'findAll').mockResolvedValue(pesanan);
  vi.spyOn(StatusLog, 'findAll').mockResolvedValue(statusLog);
  vi.spyOn(ChatLog, 'findAll').mockResolvedValue(chatLog);
  vi.spyOn(Eskalasi, 'findAll').mockResolvedValue(eskalasi);

  return { pesanan, statusLog, chatLog, eskalasi };
}

describe('Dashboard owner: statistik nyata dari database', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('GET /api/owner/statistik menghitung KPI, chatbot, dan metrik PRD dari baris tabel', async () => {
    siapkanData();
    const agent = await loginAs('owner', vi);

    const res = await agent.get('/api/owner/statistik?periode=7h');

    expect(res.status).toBe(200);
    expect(res.body.sukses).toBe(true);

    const data = res.body.data;
    expect(data.periode.kode).toBe('7h');
    expect(data.periode.label).toBe('7 hari terakhir');

    // KPI: 2 pesanan, pendapatan 50.000 + 25.000, 1 selesai, proses 90 menit.
    expect(data.kpi.pesananMasuk).toBe(2);
    expect(data.kpi.pendapatan).toBe(75000);
    expect(data.kpi.pesananSelesai).toBe(1);
    expect(data.kpi.rataProsesMs).toBe(90 * MENIT);

    // ChatLog: rata-rata 2 detik, p95 3 detik, 2 dijawab, 1 eskalasi, 1 error.
    expect(data.chat.totalPercakapan).toBe(3);
    expect(data.chat.rataResponsMs).toBe(2000);
    expect(data.chat.p95ResponsMs).toBe(3000);
    expect(data.chat.persenDijawab).toBe(66.7);
    expect(data.chat.persenDieskalasi).toBe(33.3);
    expect(data.chat.persenError).toBe(33.3);
    expect(data.chat.modelCadangan).toBe(1);
    expect(data.chat.perHari).toHaveLength(7);
    expect(data.chat.perHari.reduce((total, hari) => total + hari.jumlah, 0)).toBe(3);
    expect(data.chat.jamTersibuk.jumlah).toBe(2);

    // M-01 = 30 detik (lolos target 1 menit), M-02 = 2 detik (lolos target 5 menit).
    expect(data.prd.m01.nilaiMs).toBe(30000);
    expect(data.prd.m01.sampel).toBe(1);
    expect(data.prd.m01.lolos).toBe(true);
    expect(data.prd.m02.nilaiMs).toBe(2000);
    expect(data.prd.m02.lolos).toBe(true);

    // Performa pegawai: dua baris StatusLog milik pegawai id 2.
    expect(data.performaPegawai).toHaveLength(1);
    expect(data.performaPegawai[0]).toMatchObject({ id: 2, nama: 'Siti Rahma', shift: 'Pagi', jumlahUpdate: 2 });
  });

  it('periode tidak dikenal jatuh ke hari ini, bukan error', async () => {
    siapkanData();
    const agent = await loginAs('owner', vi);

    const res = await agent.get('/api/owner/statistik?periode=kemarin');

    expect(res.status).toBe(200);
    expect(res.body.data.periode.kode).toBe('hari');
    expect(res.body.data.chat.perHari).toHaveLength(1);
  });

  it('GET /owner merender angka nyata, bagan eskalasi, dan performa pegawai', async () => {
    siapkanData();
    const agent = await loginAs('owner', vi);

    const res = await agent.get('/owner?periode=7h');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Rp75.000');
    expect(res.text).toContain('Pesanan masuk');
    expect(res.text).toContain('Kemeja saya luntur setelah dicuci.');
    expect(res.text).toContain('https://wa.me/6281234567890?text=');
    expect(res.text).toContain('Tandai ditangani');
    expect(res.text).toContain('Siti Rahma');
    expect(res.text).toContain('2 update');
    expect(res.text).toContain('id="grafikChat"');
    expect(res.text).not.toContain('100% Data Valid');
    expect(res.text).not.toContain('Sistem Stabil');
    expect(res.text).not.toContain('35 Detik');
  });

  it('GET /owner menampilkan keadaan kosong yang jelas tanpa angka contoh', async () => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue([]);
    vi.spyOn(StatusLog, 'findAll').mockResolvedValue([]);
    vi.spyOn(ChatLog, 'findAll').mockResolvedValue([]);
    vi.spyOn(Eskalasi, 'findAll').mockResolvedValue([]);
    const agent = await loginAs('owner', vi);

    const res = await agent.get('/owner');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Belum ada pesanan yang dibuat pada periode ini');
    expect(res.text).toContain('Belum ada percakapan chatbot pada periode ini');
    expect(res.text).toContain('Tidak ada eskalasi baru atau eskalasi pada periode ini');
    expect(res.text).not.toContain('id="grafikChat"');
    expect(res.text).not.toContain('WZ-1002');
  });

  it('GET /owner tetap tampil dengan pesan galat jika statistik gagal dihitung', async () => {
    vi.spyOn(Pesanan, 'findAll').mockRejectedValue(new Error('DB mati'));
    vi.spyOn(StatusLog, 'findAll').mockResolvedValue([]);
    vi.spyOn(ChatLog, 'findAll').mockResolvedValue([]);
    const agent = await loginAs('owner', vi);

    const res = await agent.get('/owner');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Statistik gagal dihitung dari database');
    expect(res.text).not.toContain('Rp75.000');
  });

  it('tamu mendapat 401 dan pegawai mendapat 403 pada endpoint statistik', async () => {
    const tamu = await request(app).get('/api/owner/statistik');
    expect(tamu.status).toBe(401);

    const pegawai = await loginAs('pegawai', vi);
    const res = await pegawai.get('/api/owner/statistik');
    expect(res.status).toBe(403);
  });
});

describe('Dashboard owner: tindak lanjut eskalasi dan kelola pegawai', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('PATCH /api/owner/eskalasi/:id/tangani menyimpan status, owner, dan waktu', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(Eskalasi, 'findByPk').mockResolvedValue({ id: 9, status: 'baru', update });
    const agent = await loginAs('owner', vi);

    const res = await agent.patch('/api/owner/eskalasi/9/tangani');

    expect(res.status).toBe(200);
    expect(res.body.sukses).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      status: 'ditangani',
      ditanganiOleh: USER_FIXTURES.owner.id,
      ditanganiPada: expect.any(Date)
    }));
  });

  it('POST /api/owner/pegawai menyimpan PIN sebagai hash dan menolak PIN tidak valid', async () => {
    const agent = await loginAs('owner', vi);
    User.findOne.mockResolvedValue(null);
    const create = vi.spyOn(User, 'create').mockImplementation(async (data) => ({ id: 10, ...data }));

    const res = await agent
      .post('/api/owner/pegawai')
      .send({ nama: 'Ayu Lestari', shift: 'Malam', pin: '4321' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ id: 10, nama: 'Ayu Lestari', shift: 'Malam', aktif: true });
    const disimpan = create.mock.calls[0][0];
    expect(disimpan.pinHash).not.toBe('4321');
    expect(await bcrypt.compare('4321', disimpan.pinHash)).toBe(true);

    const ditolak = await agent
      .post('/api/owner/pegawai')
      .send({ nama: 'Ayu Lestari', shift: 'Malam', pin: '12' });
    expect(ditolak.status).toBe(400);
    expect(ditolak.body.sukses).toBe(false);
  });

  it('PATCH /api/owner/pegawai/:id menonaktifkan pegawai, POST reset-pin mengganti hash', async () => {
    const agent = await loginAs('owner', vi);
    const update = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(User, 'findByPk').mockImplementation(async (id) => {
      const dasar = Number(id) === USER_FIXTURES.owner.id ? USER_FIXTURES.owner : USER_FIXTURES.pegawai;
      return { ...dasar, update };
    });

    const nonaktif = await agent.patch('/api/owner/pegawai/2').send({ aktif: false });
    expect(nonaktif.status).toBe(200);
    expect(nonaktif.body.data.aktif).toBe(false);
    expect(update).toHaveBeenCalledWith({ aktif: false });

    update.mockClear();
    const reset = await agent.post('/api/owner/pegawai/2/reset-pin').send({ pin: '9876' });
    expect(reset.status).toBe(200);
    const hashBaru = update.mock.calls[0][0].pinHash;
    expect(hashBaru).not.toBe('9876');
    expect(await bcrypt.compare('9876', hashBaru)).toBe(true);
  });
});
