import { describe, it, expect } from 'vitest';
const { normalisasiWA } = require('../../../utils/whatsapp');

describe('utils/whatsapp normalisasiWA', () => {
  it.each([
    ['081234567890', '6281234567890'],
    ['6281234567890', '6281234567890'],
    ['+6281234567890', '6281234567890'],
    ['81234567890', '6281234567890'],
    ['0812-3456-7890', '6281234567890'],
    ['0812 3456 7890', '6281234567890'],
    ['0812.3456.789', '628123456789'],
  ])('%s -> %s', (input, hasil) => {
    expect(normalisasiWA(input)).toEqual({ ok: true, nomor: hasil });
  });

  it.each([undefined, null, '', '   '])('menolak kosong (%s)', (input) => {
    expect(normalisasiWA(input)).toEqual({ ok: false, alasan: 'Nomor WhatsApp wajib diisi.' });
  });

  it.each(['08123abc456', '0812/3456/7890', '62+81234567', '(0812)34567890'])('menolak karakter selain angka (%s)', (input) => {
    expect(normalisasiWA(input).alasan).toBe('Nomor WhatsApp hanya boleh berisi angka.');
  });

  it('menolak nomor di luar Indonesia', () => {
    expect(normalisasiWA('4412345678901').alasan).toContain('Indonesia');
  });

  it('menolak kurang dari 10 digit setelah normalisasi', () => {
    const hasil = normalisasiWA('0812345');
    expect(hasil.ok).toBe(false);
    expect(hasil.alasan).toBe('Nomor WhatsApp harus 10-15 digit (sekarang 8 digit).');
  });

  it('menolak lebih dari 15 digit', () => {
    const hasil = normalisasiWA('0812345678901234');
    expect(hasil.ok).toBe(false);
    expect(hasil.alasan).toContain('10-15 digit');
  });

  it('batas 10 dan 15 digit diterima', () => {
    expect(normalisasiWA('62812345678').ok).toBe(true);
    expect(normalisasiWA('6281234567').ok).toBe(true);
    expect(normalisasiWA('628123456789012').ok).toBe(true);
  });
});
