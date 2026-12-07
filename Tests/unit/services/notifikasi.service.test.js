import { describe, it, expect, vi, beforeEach } from 'vitest';
const NotifLog = require('../../../models/notifLog');
const {
  susunPesanTimbang,
  susunPesanSiapDiambil,
  kirimNotifTimbang,
  kirimNotifSiapDiambil
} = require('../../../services/notifikasi.service');

const pesanan = {
  id: 7,
  customerName: 'Budi Santoso',
  phone: '6281234567890',
  kodePaket: 'REG_SETRIKA',
  beratKg: 2.5,
  totalHarga: 20000,
  estimasiSelesai: new Date('2026-12-10T03:00:00Z')
};

describe('services/notifikasi.service', () => {
  let create;

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.WA_DRIVER = 'simulasi';
    create = vi.spyOn(NotifLog, 'create').mockResolvedValue({});
  });

  it('menyusun pesan timbang berisi nota, paket, berat, total, dan estimasi', () => {
    const isi = susunPesanTimbang(pesanan);
    expect(isi).toContain('#WZ-7');
    expect(isi).toContain('Reguler Cuci Setrika');
    expect(isi).toContain('2.5 kg');
    expect(isi).toContain('Rp20.000');
    expect(isi).toContain('Estimasi selesai');
  });

  it('menyusun pesan siap diambil berisi nota dan total', () => {
    const isi = susunPesanSiapDiambil(pesanan);
    expect(isi).toContain('SIAP DIAMBIL');
    expect(isi).toContain('#WZ-7');
    expect(isi).toContain('Rp20.000');
  });

  it('mencatat NotifLog terkirim untuk notifikasi timbang', async () => {
    const hasil = await kirimNotifTimbang(pesanan);

    expect(hasil.ok).toBe(true);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      pesananId: 7,
      nomor: '6281234567890',
      status: 'terkirim',
      alasanGagal: null
    }));
  });

  it('mencatat NotifLog gagal saat nomor tidak valid', async () => {
    const hasil = await kirimNotifSiapDiambil({ ...pesanan, phone: '0812' });

    expect(hasil.ok).toBe(false);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      pesananId: 7,
      nomor: '0812',
      status: 'gagal'
    }));
  });

  it('tidak melempar saat pencatatan NotifLog gagal', async () => {
    create.mockRejectedValue(new Error('tabel notif mati'));

    await expect(kirimNotifSiapDiambil(pesanan)).resolves.toMatchObject({ ok: true });
  });
});
