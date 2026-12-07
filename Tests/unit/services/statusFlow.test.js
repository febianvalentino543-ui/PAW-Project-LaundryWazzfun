import { describe, it, expect } from 'vitest';
const {
  STATUS,
  ALUR_LIPAT,
  ALUR_SETRIKA,
  PESAN_LIPAT,
  alurStatus,
  bolehUbah,
} = require('../../../services/statusFlow');
const { DAFTAR_KODE } = require('../../../config/paket');

const pesanan = (kodePaket, status) => ({ id: 1, kodePaket, status });

describe('services/statusFlow', () => {
  describe('alurStatus', () => {
    it('paket lipat: tanpa Sedang Disetrika', () => {
      const lipat = ['Menunggu Timbang', 'Diterima', 'Sedang Dicuci', 'Siap Diambil'];
      expect(alurStatus('REG_LIPAT')).toEqual(lipat);
      expect(alurStatus('EXP_LIPAT')).toEqual(lipat);
    });

    it('paket setrika: dengan Sedang Disetrika sebelum Siap Diambil', () => {
      const setrika = ['Menunggu Timbang', 'Diterima', 'Sedang Dicuci', 'Sedang Disetrika', 'Siap Diambil'];
      expect(alurStatus('REG_SETRIKA')).toEqual(setrika);
      expect(alurStatus('EXP_SETRIKA')).toEqual(setrika);
    });

    it('kode paket tidak dikenal mengembalikan array kosong', () => {
      expect(alurStatus('BEDCOVER')).toEqual([]);
      expect(alurStatus(undefined)).toEqual([]);
      expect(alurStatus('toString')).toEqual([]);
    });

    it('mengembalikan salinan, mengubahnya tidak merusak alur asli', () => {
      const alur = alurStatus('REG_LIPAT');
      alur.push('Rusak');
      expect(alurStatus('REG_LIPAT')).toEqual([...ALUR_LIPAT]);
    });

    it('setiap kode di katalog punya alur', () => {
      DAFTAR_KODE.forEach((kode) => expect(alurStatus(kode).length).toBeGreaterThan(0));
    });
  });

  describe('bolehUbah: maju satu langkah', () => {
    it.each([
      ['REG_LIPAT', STATUS.DITERIMA, STATUS.DICUCI],
      ['REG_LIPAT', STATUS.DICUCI, STATUS.SIAP_DIAMBIL],
      ['REG_SETRIKA', STATUS.DITERIMA, STATUS.DICUCI],
      ['REG_SETRIKA', STATUS.DICUCI, STATUS.DISETRIKA],
      ['EXP_SETRIKA', STATUS.DISETRIKA, STATUS.SIAP_DIAMBIL],
    ])('%s: %s -> %s diizinkan untuk pegawai', (kode, dari, ke) => {
      expect(bolehUbah(pesanan(kode, dari), ke, { role: 'pegawai' })).toEqual({ ok: true, alasan: null });
    });

    it('role default pegawai', () => {
      expect(bolehUbah(pesanan('REG_LIPAT', STATUS.DITERIMA), STATUS.DICUCI).ok).toBe(true);
    });
  });

  describe('bolehUbah: paket lipat tidak bisa ke Disetrika', () => {
    it.each(['REG_LIPAT', 'EXP_LIPAT'])('%s ditolak dengan pesan khusus, untuk pegawai maupun owner', (kode) => {
      for (const role of ['pegawai', 'owner']) {
        for (const dari of ALUR_LIPAT) {
          const hasil = bolehUbah(pesanan(kode, dari), 'Sedang Disetrika', { role, alasan: 'koreksi data' });
          expect(hasil).toEqual({ ok: false, alasan: PESAN_LIPAT });
        }
      }
    });

    it('pesan penolakan sesuai teks yang disepakati', () => {
      expect(PESAN_LIPAT).toBe('Pelanggan ini memilih Cuci Lipat, tidak ada proses setrika.');
    });
  });

  describe('bolehUbah: lompat langkah ditolak', () => {
    it('Diterima -> Siap Diambil (setrika) ditolak, menyebut langkah berikutnya', () => {
      const hasil = bolehUbah(pesanan('REG_SETRIKA', STATUS.DITERIMA), STATUS.SIAP_DIAMBIL, { role: 'owner' });
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('satu langkah');
      expect(hasil.alasan).toContain('Sedang Dicuci');
    });

    it('Sedang Dicuci -> Siap Diambil (setrika) ditolak karena melewati Disetrika', () => {
      const hasil = bolehUbah(pesanan('EXP_SETRIKA', STATUS.DICUCI), STATUS.SIAP_DIAMBIL);
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('Sedang Disetrika');
    });
  });

  describe('bolehUbah: Menunggu Timbang', () => {
    it('tidak bisa diubah lewat status, harus lewat timbang', () => {
      const hasil = bolehUbah(pesanan('REG_LIPAT', STATUS.MENUNGGU_TIMBANG), STATUS.DITERIMA, { role: 'owner' });
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('belum ditimbang');
    });

    it('owner tidak bisa memundurkan Diterima ke Menunggu Timbang', () => {
      const hasil = bolehUbah(pesanan('REG_LIPAT', STATUS.DITERIMA), STATUS.MENUNGGU_TIMBANG, {
        role: 'owner',
        alasan: 'salah timbang',
      });
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('Menunggu Timbang');
    });
  });

  describe('bolehUbah: mundur satu langkah', () => {
    const dicuci = pesanan('REG_SETRIKA', STATUS.DISETRIKA);

    it('pegawai tidak boleh mundur', () => {
      const hasil = bolehUbah(dicuci, STATUS.DICUCI, { role: 'pegawai', alasan: 'salah klik tombol' });
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('Hanya owner');
    });

    it('owner tanpa alasan ditolak', () => {
      for (const alasan of [undefined, '', '   ', 'abc', 123]) {
        const hasil = bolehUbah(dicuci, STATUS.DICUCI, { role: 'owner', alasan });
        expect(hasil.ok).toBe(false);
        expect(hasil.alasan).toContain('Alasan koreksi wajib');
      }
    });

    it('owner dengan alasan diizinkan', () => {
      const hasil = bolehUbah(dicuci, STATUS.DICUCI, { role: 'owner', alasan: 'Kerah masih bernoda, cuci ulang' });
      expect(hasil).toEqual({ ok: true, alasan: null });
    });

    it('owner tidak boleh mundur dua langkah', () => {
      const hasil = bolehUbah(pesanan('REG_SETRIKA', STATUS.SIAP_DIAMBIL), STATUS.DICUCI, {
        role: 'owner',
        alasan: 'cuci ulang semuanya',
      });
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('mundur satu langkah');
    });

    it('owner paket lipat mundur dari Siap Diambil ke Sedang Dicuci (satu langkah di alur lipat)', () => {
      const hasil = bolehUbah(pesanan('EXP_LIPAT', STATUS.SIAP_DIAMBIL), STATUS.DICUCI, {
        role: 'owner',
        alasan: 'Masih basah saat dicek',
      });
      expect(hasil.ok).toBe(true);
    });
  });

  describe('bolehUbah: input tidak valid', () => {
    it('pesanan null', () => {
      expect(bolehUbah(null, STATUS.DICUCI).ok).toBe(false);
    });

    it('kode paket tidak dikenal', () => {
      const hasil = bolehUbah(pesanan('BEDCOVER', STATUS.DITERIMA), STATUS.DICUCI);
      expect(hasil).toEqual({ ok: false, alasan: 'Paket pesanan tidak dikenal.' });
    });

    it.each([undefined, null, '', '  ', 42])('status baru kosong/bukan teks (%s)', (statusBaru) => {
      const hasil = bolehUbah(pesanan('REG_LIPAT', STATUS.DITERIMA), statusBaru);
      expect(hasil).toEqual({ ok: false, alasan: 'Status baru wajib diisi.' });
    });

    it('status baru di luar alur', () => {
      const hasil = bolehUbah(pesanan('REG_LIPAT', STATUS.DITERIMA), 'Selesai');
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('tidak dikenal');
    });

    it('status saat ini tidak sesuai alur paket', () => {
      const hasil = bolehUbah(pesanan('REG_LIPAT', 'Disetrika'), STATUS.SIAP_DIAMBIL);
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('tidak sesuai alur');
    });

    it('status sama dengan sekarang', () => {
      const hasil = bolehUbah(pesanan('REG_LIPAT', STATUS.DICUCI), STATUS.DICUCI);
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('sudah berstatus');
    });

    it('alur setrika berisi Disetrika tepat sebelum Siap Diambil', () => {
      expect(ALUR_SETRIKA.indexOf(STATUS.DISETRIKA)).toBe(ALUR_SETRIKA.indexOf(STATUS.SIAP_DIAMBIL) - 1);
    });
  });
});
