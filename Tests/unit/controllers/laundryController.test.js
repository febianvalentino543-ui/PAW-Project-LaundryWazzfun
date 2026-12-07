import { describe, it, expect, vi, beforeEach } from 'vitest';
const sequelize = require('../../../config/database');
const Pesanan = require('../../../models/pesanan');
const StatusLog = require('../../../models/statusLog');
const NotifLog = require('../../../models/notifLog');
const {
  getAllPesanan,
  getPesananById,
  createPesanan,
  timbangPesanan,
  updateStatusPesanan,
  deletePesanan,
} = require('../../../controllers/laundryController');
const { PESAN_LIPAT } = require('../../../services/statusFlow');
const { samplePesanan, validPayload } = require('../../fixtures/pesanan');

const PEGAWAI = { id: 2, nama: 'Siti Rahma', role: 'pegawai', shift: 'Pagi' };
const OWNER = { id: 1, nama: 'Bpk. Umuh Muchtar', role: 'owner', shift: null };
const TRX = { id: 'trx' };

function createRes(user = PEGAWAI) {
  return {
    locals: { user },
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

const bodyOf = (res) => res.json.mock.calls[0][0];

describe('laundryController', () => {
  let logCreate;
  let notifCreate;

  beforeEach(() => {
    // Sembunyikan log console (error / simulasi WhatsApp) agar output test bersih
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(sequelize, 'transaction').mockImplementation(async (fn) => fn(TRX));
    logCreate = vi.spyOn(StatusLog, 'create').mockResolvedValue({});
    notifCreate = vi.spyOn(NotifLog, 'create').mockResolvedValue({});
  });

  describe('getAllPesanan', () => {
    it('mengambil semua pesanan diurutkan dari yang terbaru', async () => {
      const findAll = vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
      const res = createRes();

      await getAllPesanan({}, res);

      expect(findAll).toHaveBeenCalledWith({ order: [['createdAt', 'DESC']] });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ sukses: true, data: samplePesanan });
    });

    it('mengembalikan 500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findAll').mockRejectedValue(new Error('DB mati'));
      const res = createRes();
      await getAllPesanan({}, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('getPesananById', () => {
    it('mengembalikan detail pesanan jika ditemukan', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(samplePesanan[0]);
      const res = createRes();
      await getPesananById({ params: { id: '1' } }, res);
      expect(res.json).toHaveBeenCalledWith({ sukses: true, data: samplePesanan[0] });
    });

    it('mengembalikan 404 jika pesanan tidak ditemukan', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const res = createRes();
      await getPesananById({ params: { id: '99' } }, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('mengembalikan 500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockRejectedValue(new Error('DB mati'));
      const res = createRes();
      await getPesananById({ params: { id: '1' } }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('createPesanan (validasi input)', () => {
    let create;
    beforeEach(() => {
      create = vi.spyOn(Pesanan, 'create');
    });

    it('menolak nama pelanggan kurang dari 3 karakter', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, customerName: 'Al' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toContain('Nama pelanggan minimal 3 karakter');
    });

    it('menolak jika nama pelanggan tidak dikirim', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, customerName: undefined } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toContain('sekarang 0');
    });

    it('menolak nama lebih dari 100 karakter', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, customerName: 'A'.repeat(101) } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toContain('maksimal 100');
    });

    it('menolak nomor WhatsApp kurang dari 10 digit', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, phone: '08123' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toContain('10-15 digit');
    });

    it('menolak nomor WhatsApp berisi huruf', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, phone: '0857abc44321' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toBe('Nomor WhatsApp hanya boleh berisi angka.');
    });

    it('menolak jika nomor WhatsApp tidak dikirim', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, phone: undefined } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toBe('Nomor WhatsApp wajib diisi.');
    });

    it.each([undefined, '', 'BEDCOVER', 'constructor'])('menolak kodePaket tidak dikenal (%s)', async (kodePaket) => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, kodePaket } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toContain('Paket tidak dikenal');
    });

    it('menolak catatan lebih dari 500 karakter', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, catatan: 'x'.repeat(501) } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toContain('Catatan maksimal');
    });

    it('menolak body kosong tanpa crash', async () => {
      const res = createRes(null);
      await createPesanan({}, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('tidak menyimpan apa pun saat input tidak valid', async () => {
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, phone: '0812' } }, res);
      expect(create).not.toHaveBeenCalled();
      expect(logCreate).not.toHaveBeenCalled();
    });
  });

  describe('createPesanan (simpan data)', () => {
    it('menyimpan pesanan baru: nama dirapikan, WA 62xxx, status Menunggu Timbang', async () => {
      const create = vi
        .spyOn(Pesanan, 'create')
        .mockImplementation(async (data) => ({ id: 3, ...data }));
      const res = createRes(null);

      await createPesanan({ body: validPayload }, res);

      expect(create).toHaveBeenCalledWith(
        {
          customerName: 'Andi Wijaya',
          phone: '6285712344321',
          kodePaket: 'REG_SETRIKA',
          beratKg: null,
          totalHarga: null,
          estimasiSelesai: null,
          status: 'Menunggu Timbang',
          catatan: '1 Jas Hitam',
        },
        { transaction: TRX }
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(bodyOf(res).data.status).toBe('Menunggu Timbang');
    });

    it('mengabaikan harga, berat, status, dan estimasi kiriman client', async () => {
      const create = vi.spyOn(Pesanan, 'create').mockImplementation(async (data) => ({ id: 5, ...data }));
      const res = createRes(null);

      await createPesanan({
        body: {
          ...validPayload,
          totalHarga: 1,
          beratKg: 50,
          status: 'Siap Diambil',
          estimasiSelesai: '2020-01-01',
          ditimbangOleh: 1,
        },
      }, res);

      const data = create.mock.calls[0][0];
      expect(data.totalHarga).toBeNull();
      expect(data.beratKg).toBeNull();
      expect(data.estimasiSelesai).toBeNull();
      expect(data.status).toBe('Menunggu Timbang');
      expect(data).not.toHaveProperty('ditimbangOleh');
    });

    it('mencatat StatusLog awal (dari null ke Menunggu Timbang, tanpa user)', async () => {
      vi.spyOn(Pesanan, 'create').mockResolvedValue({ id: 7 });
      const res = createRes(null);

      await createPesanan({ body: validPayload }, res);

      expect(logCreate).toHaveBeenCalledWith(
        { pesananId: 7, dari: null, ke: 'Menunggu Timbang', userId: null },
        { transaction: TRX }
      );
    });

    it('mengisi catatan kosong jika catatan tidak dikirim', async () => {
      const create = vi.spyOn(Pesanan, 'create').mockResolvedValue({ id: 4 });
      const res = createRes(null);
      await createPesanan({ body: { ...validPayload, catatan: undefined } }, res);
      expect(create.mock.calls[0][0].catatan).toBe('');
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('mengembalikan 500 jika gagal menyimpan ke database', async () => {
      vi.spyOn(Pesanan, 'create').mockRejectedValue(new Error('DB mati'));
      const res = createRes(null);
      await createPesanan({ body: validPayload }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('timbangPesanan', () => {
    const menunggu = (kodePaket = 'EXP_SETRIKA') => ({
      id: 3,
      kodePaket,
      status: 'Menunggu Timbang',
      beratKg: null,
      totalHarga: null,
    });

    it('menghitung total & estimasi di server lalu status menjadi Diterima', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(menunggu('EXP_SETRIKA'));
      const update = vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes(PEGAWAI);
      const sebelum = Date.now();

      await timbangPesanan({ params: { id: '3' }, body: { beratKg: '2,5', totalHarga: 1 } }, res);

      const [perubahan, opsi] = update.mock.calls[0];
      expect(perubahan).toMatchObject({
        beratKg: 2.5,
        totalHarga: 30000,
        status: 'Diterima',
        ditimbangOleh: 2,
      });
      const selisih = perubahan.estimasiSelesai.getTime() - sebelum;
      expect(selisih).toBeGreaterThanOrEqual(24 * 60 * 60 * 1000 - 1000);
      expect(selisih).toBeLessThanOrEqual(24 * 60 * 60 * 1000 + 5000);
      expect(opsi).toEqual({ where: { id: 3, status: 'Menunggu Timbang' }, transaction: TRX });
      expect(res.status).not.toHaveBeenCalled();
      expect(bodyOf(res)).toMatchObject({ sukses: true, data: { id: 3, totalHarga: 30000 } });
    });

    it('mencatat StatusLog Menunggu Timbang ke Diterima dengan userId penimbang', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(menunggu('REG_LIPAT'));
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes(OWNER);

      await timbangPesanan({ params: { id: '3' }, body: { beratKg: 4 } }, res);

      expect(logCreate).toHaveBeenCalledWith(
        { pesananId: 3, dari: 'Menunggu Timbang', ke: 'Diterima', userId: 1 },
        { transaction: TRX }
      );
    });

    it('mengirim notifikasi timbang berisi paket, berat, total, dan estimasi', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({
        ...menunggu('REG_SETRIKA'),
        customerName: 'Budi',
        phone: '6281234567890'
      });
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes(PEGAWAI);

      await timbangPesanan({ params: { id: '3' }, body: { beratKg: 2 } }, res);

      expect(notifCreate).toHaveBeenCalledTimes(1);
      const notif = notifCreate.mock.calls[0][0];
      expect(notif).toMatchObject({ pesananId: 3, nomor: '6281234567890', status: 'terkirim' });
      expect(notif.isi).toContain('#WZ-3');
      expect(notif.isi).toContain('Reguler Cuci Setrika');
      expect(notif.isi).toContain('2 kg');
      expect(notif.isi).toContain('Rp16.000');
      expect(notif.isi).toContain('Estimasi selesai');
    });

    it('kegagalan mencatat NotifLog tidak menggagalkan hasil timbang', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({
        ...menunggu('REG_LIPAT'),
        customerName: 'Budi',
        phone: '6281234567890'
      });
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      notifCreate.mockRejectedValue(new Error('tabel notif terkunci'));
      const res = createRes(PEGAWAI);

      await timbangPesanan({ params: { id: '3' }, body: { beratKg: 2 } }, res);

      expect(res.status).not.toHaveBeenCalledWith(500);
      expect(bodyOf(res).sukses).toBe(true);
    });

    it.each([undefined, '', 'abc', '0', '-1', '100.5', '1.234'])('menolak berat tidak valid (%s) dengan 400', async (beratKg) => {
      const findByPk = vi.spyOn(Pesanan, 'findByPk');
      const res = createRes();
      await timbangPesanan({ params: { id: '3' }, body: { beratKg } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(findByPk).not.toHaveBeenCalled();
    });

    it.each(['abc', '0', '-2', '1.5'])('menolak id tidak valid (%s) dengan 400', async (id) => {
      const res = createRes();
      await timbangPesanan({ params: { id }, body: { beratKg: 2 } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(bodyOf(res).pesan).toBe('ID pesanan tidak valid.');
    });

    it('404 jika pesanan tidak ada', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const res = createRes();
      await timbangPesanan({ params: { id: '9' }, body: { beratKg: 2 } }, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('422 jika pesanan sudah ditimbang', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ ...menunggu(), status: 'Diterima' });
      const update = vi.spyOn(Pesanan, 'update');
      const res = createRes();
      await timbangPesanan({ params: { id: '3' }, body: { beratKg: 2 } }, res);
      expect(res.status).toHaveBeenCalledWith(422);
      expect(bodyOf(res).pesan).toContain('sudah ditimbang');
      expect(update).not.toHaveBeenCalled();
    });

    it('409 jika staf lain menimbang lebih dulu (update 0 baris), tanpa StatusLog', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(menunggu());
      vi.spyOn(Pesanan, 'update').mockResolvedValue([0]);
      const res = createRes();
      await timbangPesanan({ params: { id: '3' }, body: { beratKg: 2 } }, res);
      expect(res.status).toHaveBeenCalledWith(409);
      expect(logCreate).not.toHaveBeenCalled();
    });

    it('500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockRejectedValue(new Error('DB mati'));
      const res = createRes();
      await timbangPesanan({ params: { id: '3' }, body: { beratKg: 2 } }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('updateStatusPesanan', () => {
    const pesananDengan = (kodePaket, status) => ({
      id: 1,
      kodePaket,
      status,
      phone: '6281234567890',
      customerName: 'Budi',
    });

    it('maju satu langkah: update bersyarat status lama + StatusLog', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_SETRIKA', 'Diterima'));
      const update = vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes(PEGAWAI);

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Dicuci' } }, res);

      expect(update).toHaveBeenCalledWith(
        { status: 'Sedang Dicuci' },
        { where: { id: 1, status: 'Diterima' }, transaction: TRX }
      );
      expect(logCreate).toHaveBeenCalledWith(
        { pesananId: 1, dari: 'Diterima', ke: 'Sedang Dicuci', userId: 2, alasan: null },
        { transaction: TRX }
      );
      expect(bodyOf(res)).toMatchObject({ sukses: true, data: { id: 1, dari: 'Diterima', status: 'Sedang Dicuci' } });
    });

    it('paket lipat ke Sedang Disetrika ditolak 422 dengan pesan khusus', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_LIPAT', 'Sedang Dicuci'));
      const update = vi.spyOn(Pesanan, 'update');
      const res = createRes(OWNER);

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Disetrika' } }, res);

      expect(res.status).toHaveBeenCalledWith(422);
      expect(bodyOf(res)).toEqual({ sukses: false, pesan: PESAN_LIPAT });
      expect(bodyOf(res).pesan).toBe('Pelanggan ini memilih Cuci Lipat, tidak ada proses setrika.');
      expect(update).not.toHaveBeenCalled();
      expect(logCreate).not.toHaveBeenCalled();
    });

    it('lompat langkah ditolak 422', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_SETRIKA', 'Diterima'));
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Siap Diambil' } }, res);
      expect(res.status).toHaveBeenCalledWith(422);
      expect(bodyOf(res).pesan).toContain('satu langkah');
    });

    it('pesanan Menunggu Timbang tidak bisa diubah lewat status (422)', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_LIPAT', 'Menunggu Timbang'));
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Diterima' } }, res);
      expect(res.status).toHaveBeenCalledWith(422);
      expect(bodyOf(res).pesan).toContain('belum ditimbang');
    });

    it('status kosong ditolak 422', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_LIPAT', 'Diterima'));
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: {} }, res);
      expect(res.status).toHaveBeenCalledWith(422);
    });

    it('pegawai tidak boleh memundurkan status (422)', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_SETRIKA', 'Sedang Dicuci'));
      const res = createRes(PEGAWAI);
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Diterima', alasan: 'salah klik tombol' } }, res);
      expect(res.status).toHaveBeenCalledWith(422);
      expect(bodyOf(res).pesan).toContain('Hanya owner');
    });

    it('owner memundurkan satu langkah dengan alasan, alasan tercatat di StatusLog', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_SETRIKA', 'Sedang Disetrika'));
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes(OWNER);

      await updateStatusPesanan({
        params: { id: '1' },
        body: { status: 'Sedang Dicuci', alasan: '  Kerah masih bernoda  ' },
      }, res);

      expect(res.status).not.toHaveBeenCalled();
      expect(logCreate).toHaveBeenCalledWith(
        { pesananId: 1, dari: 'Sedang Disetrika', ke: 'Sedang Dicuci', userId: 1, alasan: 'Kerah masih bernoda' },
        { transaction: TRX }
      );
    });

    it('owner mundur tanpa alasan ditolak 422', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_SETRIKA', 'Sedang Disetrika'));
      const res = createRes(OWNER);
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Dicuci' } }, res);
      expect(res.status).toHaveBeenCalledWith(422);
      expect(bodyOf(res).pesan).toContain('Alasan koreksi wajib');
    });

    it('409 jika status sudah diubah staf lain (update 0 baris), tanpa StatusLog', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('REG_LIPAT', 'Diterima'));
      vi.spyOn(Pesanan, 'update').mockResolvedValue([0]);
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Dicuci' } }, res);
      expect(res.status).toHaveBeenCalledWith(409);
      expect(logCreate).not.toHaveBeenCalled();
    });

    it('mengirim notifikasi WhatsApp saat status menjadi Siap Diambil', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('EXP_LIPAT', 'Sedang Dicuci'));
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Siap Diambil' } }, res);
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('6281234567890'));
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('SIAP DIAMBIL'));
      expect(notifCreate).toHaveBeenCalledWith(expect.objectContaining({
        pesananId: 1,
        nomor: '6281234567890',
        status: 'terkirim'
      }));
      expect(notifCreate.mock.calls[0][0].isi).toContain('SIAP DIAMBIL');
    });

    it('mencatat NotifLog gagal tanpa menggagalkan perubahan status', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({
        ...pesananDengan('EXP_LIPAT', 'Sedang Dicuci'),
        phone: '0812'
      });
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes();

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Siap Diambil' } }, res);

      expect(res.status).not.toHaveBeenCalledWith(500);
      expect(bodyOf(res).sukses).toBe(true);
      expect(notifCreate).toHaveBeenCalledWith(expect.objectContaining({
        pesananId: 1,
        status: 'gagal',
        alasanGagal: expect.any(String)
      }));
    });

    it('kegagalan kirim WhatsApp tidak menggagalkan update status', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('EXP_LIPAT', 'Sedang Dicuci'));
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      notifCreate.mockRejectedValue(new Error('database notif mati'));
      const res = createRes();

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Siap Diambil' } }, res);

      expect(res.status).not.toHaveBeenCalledWith(500);
      expect(bodyOf(res).sukses).toBe(true);
    });

    it('tidak mengirim WhatsApp untuk status selain Siap Diambil', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesananDengan('EXP_LIPAT', 'Diterima'));
      vi.spyOn(Pesanan, 'update').mockResolvedValue([1]);
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Dicuci' } }, res);
      expect(console.log).not.toHaveBeenCalled();
    });

    it('400 jika id tidak valid', async () => {
      const res = createRes();
      await updateStatusPesanan({ params: { id: 'abc' }, body: { status: 'Sedang Dicuci' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('404 jika pesanan tidak ditemukan', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const res = createRes();
      await updateStatusPesanan({ params: { id: '99' }, body: { status: 'Sedang Dicuci' } }, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockRejectedValue(new Error('DB mati'));
      const res = createRes();
      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Dicuci' } }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('deletePesanan', () => {
    it('menghapus pesanan yang ditemukan', async () => {
      const destroy = vi.fn().mockResolvedValue();
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, destroy });
      const res = createRes(OWNER);
      await deletePesanan({ params: { id: '1' } }, res);
      expect(destroy).toHaveBeenCalled();
      expect(bodyOf(res).pesan).toContain('#1 berhasil dihapus');
    });

    it('mengembalikan 404 jika pesanan tidak ditemukan', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const res = createRes(OWNER);
      await deletePesanan({ params: { id: '99' } }, res);
      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('mengembalikan 500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockRejectedValue(new Error('DB mati'));
      const res = createRes(OWNER);
      await deletePesanan({ params: { id: '1' } }, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
