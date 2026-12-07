import { describe, it, expect } from 'vitest';
const {
  tebakKodePaket,
  parseBeratLama,
  normalisasiStatusLama,
  petakanBarisLama,
} = require('../../../scripts/migrations/fase3-pesanan');

describe('migrasi fase 3: fungsi pemetaan data lama', () => {
  describe('tebakKodePaket', () => {
    it.each([
      ['Cuci Setrika Reguler', 'REG_SETRIKA', true],
      ['Cuci Lipat Kiloan', 'REG_LIPAT', true],
      ['Express Cuci Setrika', 'EXP_SETRIKA', true],
      ['Cuci Lipat Kilat', 'EXP_LIPAT', true],
      ['Kiloan Express Setrika', 'EXP_SETRIKA', true],
    ])('%s -> %s', (service, kode, pasti) => {
      expect(tebakKodePaket(service)).toEqual({ kode, pasti });
    });

    it.each([['Cuci Satuan Premium'], ['Bed Cover'], [''], [null], [undefined]])(
      'teks tak jelas "%s" jatuh ke REG_SETRIKA dan ditandai tidak pasti',
      (service) => {
        expect(tebakKodePaket(service)).toEqual({ kode: 'REG_SETRIKA', pasti: false });
      }
    );
  });

  describe('parseBeratLama', () => {
    it.each([
      ['3', 3],
      [3.5, 3.5],
      ['3.5 kg', 3.5],
      ['3,5kg', 3.5],
      [' 12 ', 12],
    ])('membaca %s sebagai %s kg', (input, hasil) => {
      expect(parseBeratLama(input)).toBe(hasil);
    });

    it.each([['2 pcs'], ['3 buah'], ['abc'], [''], [null], [undefined], ['0'], ['150']])(
      'mengembalikan null untuk "%s"',
      (input) => {
        expect(parseBeratLama(input)).toBeNull();
      }
    );
  });

  describe('normalisasiStatusLama', () => {
    it('memetakan status lama ke status baru', () => {
      expect(normalisasiStatusLama('Dicuci', 'REG_SETRIKA')).toBe('Sedang Dicuci');
      expect(normalisasiStatusLama('Disetrika', 'REG_SETRIKA')).toBe('Sedang Disetrika');
      expect(normalisasiStatusLama('Selesai', 'REG_LIPAT')).toBe('Siap Diambil');
      expect(normalisasiStatusLama('Diterima', 'REG_LIPAT')).toBe('Diterima');
    });

    it('paket lipat tidak boleh Disetrika: turun ke Sedang Dicuci', () => {
      expect(normalisasiStatusLama('Disetrika', 'REG_LIPAT')).toBe('Sedang Dicuci');
      expect(normalisasiStatusLama('Sedang Disetrika', 'EXP_LIPAT')).toBe('Sedang Dicuci');
    });

    it('status di luar alur jatuh ke Diterima', () => {
      expect(normalisasiStatusLama('Menunggu Timbang', 'REG_LIPAT')).toBe('Menunggu Timbang');
      expect(normalisasiStatusLama('Entah', 'REG_SETRIKA')).toBe('Diterima');
    });
  });

  describe('petakanBarisLama', () => {
    const baris = {
      id: 1,
      service: 'Cuci Setrika Reguler',
      phone: '081234567890',
      weightQty: '3',
      totalHarga: 24000,
      status: 'Dicuci',
      createdAt: '2026-11-30T02:00:00Z',
    };

    it('menghitung ulang harga sesuai katalog dan menormalkan WA', () => {
      const { nilai, peringatan } = petakanBarisLama(baris);
      expect(nilai).toMatchObject({
        kodePaket: 'REG_SETRIKA',
        beratKg: 3,
        totalHarga: 24000,
        status: 'Sedang Dicuci',
        phone: '6281234567890',
      });
      expect(nilai.estimasiSelesai).toBeInstanceOf(Date);
      expect(peringatan).toEqual([]);
    });

    it('mencatat peringatan jika totalHarga lama beda dari katalog', () => {
      const { nilai, peringatan } = petakanBarisLama({ ...baris, totalHarga: 99999 });
      expect(nilai.totalHarga).toBe(24000);
      expect(peringatan.join(' ')).toContain('99999 diganti 24000');
    });

    it('layanan tak dikenali dipetakan ke REG_SETRIKA dengan peringatan', () => {
      const { nilai, peringatan } = petakanBarisLama({ ...baris, service: 'Cuci Satuan Premium' });
      expect(nilai.kodePaket).toBe('REG_SETRIKA');
      expect(peringatan.join(' ')).toContain('tidak dikenali');
    });

    it('berat tak terbaca: pesanan berjalan dikembalikan ke Menunggu Timbang', () => {
      const { nilai, peringatan } = petakanBarisLama({ ...baris, weightQty: '3 pcs' });
      expect(nilai.status).toBe('Menunggu Timbang');
      expect(nilai.totalHarga).toBeNull();
      expect(nilai.beratKg).toBeNull();
      expect(peringatan.join(' ')).toContain('Menunggu Timbang');
    });

    it('berat tak terbaca tapi pesanan selesai: status & harga lama dipertahankan', () => {
      const { nilai, peringatan } = petakanBarisLama({
        ...baris,
        weightQty: '3 pcs',
        status: 'Selesai',
        totalHarga: 27000,
      });
      expect(nilai.status).toBe('Siap Diambil');
      expect(nilai.totalHarga).toBe(27000);
      expect(peringatan.join(' ')).toContain('tak terbaca');
    });

    it('paket lipat dengan status lama Disetrika turun ke Sedang Dicuci', () => {
      const { nilai } = petakanBarisLama({ ...baris, service: 'Cuci Lipat Kiloan', status: 'Disetrika' });
      expect(nilai.kodePaket).toBe('REG_LIPAT');
      expect(nilai.status).toBe('Sedang Dicuci');
    });

    it('nomor WA tidak valid dicatat sebagai peringatan dan dipotong 15 digit', () => {
      const { nilai, peringatan } = petakanBarisLama({ ...baris, phone: '0812345678901234567' });
      expect(nilai.phone).toHaveLength(15);
      expect(peringatan.join(' ')).toContain('nomor WA');
    });
  });
});