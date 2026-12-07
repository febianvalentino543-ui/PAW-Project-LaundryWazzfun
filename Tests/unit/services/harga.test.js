import { describe, it, expect } from 'vitest';
const { PAKET, DAFTAR_KODE, getPaket } = require('../../../config/paket');
const {
  validasiBerat,
  hitungTotalHarga,
  hitungEstimasiSelesai,
  BERAT_MIN_KG,
  BERAT_MAKS_KG,
} = require('../../../services/harga');

describe('config/paket (katalog)', () => {
  it('berisi tepat empat paket sesuai daftar harga', () => {
    expect(DAFTAR_KODE).toEqual(['REG_LIPAT', 'REG_SETRIKA', 'EXP_LIPAT', 'EXP_SETRIKA']);
    expect(PAKET.REG_LIPAT).toMatchObject({ nama: 'Reguler Cuci Lipat', hargaPerKg: 7000, estimasiLabel: '2-3 hari', setrika: false });
    expect(PAKET.REG_SETRIKA).toMatchObject({ nama: 'Reguler Cuci Setrika', hargaPerKg: 8000, estimasiLabel: '2-3 hari', setrika: true });
    expect(PAKET.EXP_LIPAT).toMatchObject({ nama: 'Express Cuci Lipat', hargaPerKg: 9000, estimasiLabel: '1 hari', setrika: false });
    expect(PAKET.EXP_SETRIKA).toMatchObject({ nama: 'Express Cuci Setrika', hargaPerKg: 12000, estimasiLabel: '1 hari', setrika: true });
  });

  it('kode pada objek sama dengan kuncinya', () => {
    DAFTAR_KODE.forEach((kode) => expect(PAKET[kode].kode).toBe(kode));
  });

  it('katalog dibekukan, tidak bisa diubah saat runtime', () => {
    expect(Object.isFrozen(PAKET)).toBe(true);
    expect(Object.isFrozen(PAKET.REG_LIPAT)).toBe(true);
  });

  it('getPaket menolak kode tidak dikenal, termasuk properti bawaan Object', () => {
    expect(getPaket('REG_LIPAT')).toBe(PAKET.REG_LIPAT);
    expect(getPaket('reg_lipat')).toBeNull();
    expect(getPaket('constructor')).toBeNull();
    expect(getPaket(undefined)).toBeNull();
    expect(getPaket({})).toBeNull();
  });
});

describe('services/harga', () => {
  describe('hitungTotalHarga', () => {
    it.each([
      ['REG_LIPAT', 1, 7000],
      ['REG_LIPAT', 3.5, 24500],
      ['REG_SETRIKA', 3, 24000],
      ['EXP_LIPAT', 2.25, 20250],
      ['EXP_SETRIKA', 0.5, 6000],
      ['EXP_SETRIKA', 10, 120000],
    ])('%s x %s kg = Rp%s', (kode, berat, total) => {
      expect(hitungTotalHarga(kode, berat)).toBe(total);
    });

    it('bebas galat float (1.15 kg x 7000 = 8050 tepat)', () => {
      expect(1.15 * 7000).not.toBe(8050);
      expect(hitungTotalHarga('REG_LIPAT', 1.15)).toBe(8050);
    });

    it('menerima berat sebagai string DECIMAL dari Postgres', () => {
      expect(hitungTotalHarga('REG_SETRIKA', '2.50')).toBe(20000);
    });

    it('hasil selalu bilangan bulat', () => {
      expect(Number.isInteger(hitungTotalHarga('EXP_SETRIKA', 0.33))).toBe(true);
      expect(hitungTotalHarga('EXP_SETRIKA', 0.33)).toBe(3960);
    });

    it('melempar error untuk paket atau berat tidak valid', () => {
      expect(() => hitungTotalHarga('BEDCOVER', 2)).toThrow('Kode paket tidak dikenal');
      expect(() => hitungTotalHarga('REG_LIPAT', 0)).toThrow('Berat tidak valid');
      expect(() => hitungTotalHarga('REG_LIPAT', 'abc')).toThrow('Berat tidak valid');
      expect(() => hitungTotalHarga('REG_LIPAT', -1)).toThrow('Berat tidak valid');
    });
  });

  describe('hitungEstimasiSelesai', () => {
    const awal = new Date('2026-12-06T10:00:00+07:00');

    it('reguler: +3 hari (batas atas 2-3 hari)', () => {
      const hasil = hitungEstimasiSelesai('REG_LIPAT', awal);
      expect(hasil.getTime() - awal.getTime()).toBe(3 * 24 * 60 * 60 * 1000);
    });

    it('express: +1 hari', () => {
      const hasil = hitungEstimasiSelesai('EXP_SETRIKA', awal);
      expect(hasil.getTime() - awal.getTime()).toBe(24 * 60 * 60 * 1000);
    });

    it('tidak mengubah tanggal input', () => {
      const salinan = new Date(awal.getTime());
      hitungEstimasiSelesai('REG_SETRIKA', awal);
      expect(awal).toEqual(salinan);
    });

    it('melempar error untuk paket tidak dikenal', () => {
      expect(() => hitungEstimasiSelesai('X', awal)).toThrow('Kode paket tidak dikenal');
    });
  });

  describe('validasiBerat', () => {
    it.each([
      ['3', 3],
      [2.5, 2.5],
      ['1,75', 1.75],
      [' 4.2 ', 4.2],
      [BERAT_MIN_KG, BERAT_MIN_KG],
      [BERAT_MAKS_KG, BERAT_MAKS_KG],
    ])('menerima %s', (input, hasil) => {
      expect(validasiBerat(input)).toEqual({ ok: true, beratKg: hasil });
    });

    it.each([undefined, null, ''])('menolak kosong (%s)', (input) => {
      expect(validasiBerat(input)).toEqual({ ok: false, alasan: 'Berat wajib diisi.' });
    });

    it.each(['abc', '-2', '1.234', '3kg', '1e2', 'NaN'])('menolak format salah (%s)', (input) => {
      const hasil = validasiBerat(input);
      expect(hasil.ok).toBe(false);
      expect(hasil.alasan).toContain('angka');
    });

    it('menolak di bawah minimum dan di atas maksimum', () => {
      expect(validasiBerat('0').alasan).toContain('minimal');
      expect(validasiBerat('0.05').alasan).toContain('minimal');
      expect(validasiBerat('100.01').alasan).toContain('maksimal');
    });
  });
});
