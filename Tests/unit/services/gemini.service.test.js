import { describe, it, expect, vi, beforeEach } from 'vitest';
const Pesanan = require('../../../models/pesanan');
const { genAI, MODEL_NAME, FALLBACK_MODELS } = require('../../../config/gemini');
const {
  cariPesanan,
  buildSystemInstruction,
  askGemini,
} = require('../../../services/gemini.service');
const { samplePesanan } = require('../../fixtures/pesanan');

describe('gemini.service (Wazzfun CS Bot)', () => {
  beforeEach(() => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  describe('cariPesanan', () => {
    it('menemukan pesanan berdasarkan nomor HP (format +62 disamakan dengan 08)', async () => {
      const { hasil, hpDicari } = await cariPesanan('cek cucian +6281234567890');
      expect(hpDicari).toBe('081234567890');
      expect(hasil.map((p) => p.id)).toEqual([1]);
    });

    it('menemukan pesanan berdasarkan nomor nota (WZ-2)', async () => {
      const { hasil, idDicari } = await cariPesanan('status nota WZ-2 gimana?');
      expect(idDicari).toBe(2);
      expect(hasil.map((p) => p.id)).toEqual([2]);
    });

    it('menemukan pesanan berdasarkan nama pelanggan', async () => {
      const { hasil } = await cariPesanan('cucian atas nama siti aminah sudah?');
      expect(hasil.map((p) => p.id)).toEqual([2]);
    });

    it('tidak ada identitas jika pesan tidak menyebut nama/nomor', async () => {
      const { hasil, adaIdentitas } = await cariPesanan('jam buka laundry kapan?');
      expect(hasil).toHaveLength(0);
      expect(adaIdentitas).toBe(false);
    });
  });

  describe('buildSystemInstruction', () => {
    it('menyisipkan data pesanan dari database jika ditemukan', async () => {
      const instruksi = await buildSystemInstruction('cek nota WZ-1');
      expect(instruksi).toContain('[DATA PESANAN DARI DATABASE]');
      expect(instruksi).toContain('Nota WZ-1: Pelanggan Budi Santoso');
      expect(instruksi).toContain('Rp24.000');
      expect(instruksi).toContain('Status: "Sedang Dicuci"');
    });

    it('memberi tahu bot jika pesanan tidak ditemukan', async () => {
      const instruksi = await buildSystemInstruction('cek nota WZ-99');
      expect(instruksi).toContain('Tidak ditemukan pesanan');
    });

    it('meminta bot menanyakan identitas jika pelanggan belum menyebutkannya', async () => {
      const instruksi = await buildSystemInstruction();
      expect(instruksi).toContain('belum menyebutkan nama, nomor HP, atau nomor nota');
      expect(instruksi).toContain('Wazzfun Laundry');
    });

    it('tetap aman jika data pesanan tidak lengkap (tanpa total harga & waktu)', async () => {
      Pesanan.findAll.mockResolvedValue([
        { id: 7, customerName: 'Joko', phone: '081111111111', service: 'Kiloan', weightQty: '1', status: 'Diterima' },
      ]);
      const instruksi = await buildSystemInstruction('nota 7');
      expect(instruksi).toContain('Total: Rp0');
      expect(instruksi).toContain('Waktu Masuk: -');
    });
  });

  describe('askGemini', () => {
    it('mengirim pesan ke model utama dan mengembalikan teks balasan', async () => {
      const generateContent = vi.fn().mockResolvedValue({
        response: { text: () => 'Cucian kak Budi sedang dicuci.' },
      });
      const getGenerativeModel = vi
        .spyOn(genAI, 'getGenerativeModel')
        .mockReturnValue({ generateContent });

      const balasan = await askGemini('cek nota WZ-1');

      expect(getGenerativeModel).toHaveBeenCalledWith(
        expect.objectContaining({ model: MODEL_NAME, systemInstruction: expect.any(String) }),
        expect.objectContaining({ timeout: expect.any(Number) }),
      );
      expect(generateContent).toHaveBeenCalledWith('cek nota WZ-1');
      expect(balasan).toBe('Cucian kak Budi sedang dicuci.');
    });

    it('pindah ke model cadangan jika model utama overload (503)', async () => {
      const gagal = vi.fn().mockRejectedValue(Object.assign(new Error('overload'), { status: 503 }));
      const berhasil = vi.fn().mockResolvedValue({ response: { text: () => 'Jawaban model cadangan' } });
      const getGenerativeModel = vi
        .spyOn(genAI, 'getGenerativeModel')
        .mockReturnValueOnce({ generateContent: gagal })
        .mockReturnValueOnce({ generateContent: berhasil });

      const balasan = await askGemini('halo');

      expect(balasan).toBe('Jawaban model cadangan');
      expect(getGenerativeModel.mock.calls[1][0].model).toBe(FALLBACK_MODELS[0]);
    });

    it('langsung melempar error jika masalahnya API key (tidak mencoba model lain)', async () => {
      const errorKey = Object.assign(new Error('API key not valid'), { status: 400 });
      const getGenerativeModel = vi
        .spyOn(genAI, 'getGenerativeModel')
        .mockReturnValue({ generateContent: vi.fn().mockRejectedValue(errorKey) });

      await expect(askGemini('halo')).rejects.toBe(errorKey);
      expect(getGenerativeModel).toHaveBeenCalledTimes(1);
    });

    it('melempar error model utama jika semua model gagal', async () => {
      const errorUtama = Object.assign(new Error('utama sibuk'), { status: 503 });
      const errorLain = Object.assign(new Error('limit'), { status: 429 });
      const getGenerativeModel = vi
        .spyOn(genAI, 'getGenerativeModel')
        .mockReturnValueOnce({ generateContent: vi.fn().mockRejectedValue(errorUtama) })
        .mockReturnValue({ generateContent: vi.fn().mockRejectedValue(errorLain) });

      await expect(askGemini('halo')).rejects.toBe(errorUtama);
      expect(getGenerativeModel).toHaveBeenCalledTimes(1 + FALLBACK_MODELS.length);
    });
  });
});
