import { describe, it, expect, vi, beforeEach } from 'vitest';
const Pesanan = require('../../../models/pesanan');
const {
  getAllPesanan,
  getPesananById,
  createPesanan,
  updateStatusPesanan,
  deletePesanan,
} = require('../../../controllers/laundryController');
const { samplePesanan, validPayload } = require('../../fixtures/pesanan');

function createRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

describe('laundryController', () => {
  beforeEach(() => {
    // Sembunyikan log console (error / simulasi WhatsApp) agar output test bersih
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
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
    it('menolak nama pelanggan kurang dari 3 karakter', async () => {
      const res = createRes();
      await createPesanan({ body: { ...validPayload, customerName: 'Al' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].pesan).toContain('Nama pelanggan minimal 3 karakter');
    });

    it('menolak jika nama pelanggan tidak dikirim', async () => {
      const res = createRes();
      await createPesanan({ body: { ...validPayload, customerName: undefined } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].pesan).toContain('sekarang 0');
    });

    it('menolak nomor WhatsApp kurang dari 10 digit', async () => {
      const res = createRes();
      await createPesanan({ body: { ...validPayload, phone: '08123' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].pesan).toContain('Nomor WhatsApp minimal 10 digit');
    });

    it('menolak jika nomor WhatsApp tidak dikirim', async () => {
      const res = createRes();
      await createPesanan({ body: { ...validPayload, phone: undefined } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].pesan).toContain('sekarang 0 digit');
    });

    it('menolak berat/jumlah kurang dari 1', async () => {
      const res = createRes();
      await createPesanan({ body: { ...validPayload, weightQty: 0 } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].pesan).toContain('minimal bernilai 1');
    });

    it('menolak jika layanan atau total harga tidak diisi', async () => {
      const res = createRes();
      await createPesanan({ body: { ...validPayload, service: '' } }, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json.mock.calls[0][0].pesan).toContain('Data pesanan tidak lengkap');
    });
  });

  describe('createPesanan (simpan data)', () => {
    it('menyimpan pesanan baru dengan data yang dibersihkan dan status Diterima', async () => {
      const create = vi
        .spyOn(Pesanan, 'create')
        .mockImplementation(async (data) => ({ id: 3, ...data }));
      const res = createRes();

      await createPesanan({ body: validPayload }, res);

      expect(create).toHaveBeenCalledWith({
        customerName: 'Andi Wijaya',
        phone: '085712344321',
        service: 'Cuci Satuan Premium',
        weightQty: '2',
        totalHarga: 45000,
        catatan: '1 Jas Hitam',
        status: 'Diterima',
      });
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('mengisi catatan kosong jika catatan tidak dikirim', async () => {
      const create = vi.spyOn(Pesanan, 'create').mockResolvedValue({ id: 4 });
      const res = createRes();

      await createPesanan({ body: { ...validPayload, catatan: undefined } }, res);

      expect(create.mock.calls[0][0].catatan).toBe('');
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it('mengembalikan 500 jika gagal menyimpan ke database', async () => {
      vi.spyOn(Pesanan, 'create').mockRejectedValue(new Error('DB mati'));
      const res = createRes();

      await createPesanan({ body: validPayload }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('updateStatusPesanan', () => {
    it('memperbarui status pesanan dan menyimpannya', async () => {
      const pesanan = { id: 1, status: 'Diterima', save: vi.fn().mockResolvedValue() };
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesanan);
      const res = createRes();

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Sedang Dicuci' } }, res);

      expect(pesanan.status).toBe('Sedang Dicuci');
      expect(pesanan.save).toHaveBeenCalled();
      expect(res.json.mock.calls[0][0].sukses).toBe(true);
    });

    it('mengirim notifikasi WhatsApp saat status menjadi Siap Diambil', async () => {
      const pesanan = {
        id: 1,
        phone: '081234567890',
        customerName: 'Budi',
        status: 'Disetrika',
        save: vi.fn().mockResolvedValue(),
      };
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesanan);
      const res = createRes();

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Siap Diambil' } }, res);

      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Siap Diambil'));
    });

    it('status tetap sama jika body status kosong', async () => {
      const pesanan = { id: 1, status: 'Diterima', save: vi.fn().mockResolvedValue() };
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(pesanan);
      const res = createRes();

      await updateStatusPesanan({ params: { id: '1' }, body: {} }, res);

      expect(pesanan.status).toBe('Diterima');
    });

    it('mengembalikan 404 jika pesanan tidak ditemukan', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const res = createRes();

      await updateStatusPesanan({ params: { id: '99' }, body: { status: 'Dicuci' } }, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('mengembalikan 500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockRejectedValue(new Error('DB mati'));
      const res = createRes();

      await updateStatusPesanan({ params: { id: '1' }, body: { status: 'Dicuci' } }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe('deletePesanan', () => {
    it('menghapus pesanan yang ditemukan', async () => {
      const destroy = vi.fn().mockResolvedValue();
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue({ id: 1, destroy });
      const res = createRes();

      await deletePesanan({ params: { id: '1' } }, res);

      expect(destroy).toHaveBeenCalled();
      expect(res.json.mock.calls[0][0].pesan).toContain('#1 berhasil dihapus');
    });

    it('mengembalikan 404 jika pesanan tidak ditemukan', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockResolvedValue(null);
      const res = createRes();

      await deletePesanan({ params: { id: '99' } }, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it('mengembalikan 500 jika database error', async () => {
      vi.spyOn(Pesanan, 'findByPk').mockRejectedValue(new Error('DB mati'));
      const res = createRes();

      await deletePesanan({ params: { id: '1' } }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
