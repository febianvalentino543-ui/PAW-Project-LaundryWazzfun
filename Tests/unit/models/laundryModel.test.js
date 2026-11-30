import { describe, it, expect, beforeEach, afterEach } from 'vitest';
const LaundryModel = require('../../../models/laundryModel');

describe('LaundryModel (data hardcode)', () => {
  let statusAwal;

  // updateStatus mengubah array secara langsung, jadi status disimpan
  // lalu dikembalikan agar test satu tidak memengaruhi test lain.
  beforeEach(() => {
    statusAwal = LaundryModel.getAll().map((p) => p.status);
  });

  afterEach(() => {
    LaundryModel.getAll().forEach((p, i) => {
      p.status = statusAwal[i];
    });
  });

  it('getAll() mengembalikan daftar pesanan lengkap', () => {
    const data = LaundryModel.getAll();
    expect(data).toHaveLength(3);
    expect(data[0]).toMatchObject({ id: 'WZ-1001', namaPelanggan: 'Bpk. Agus' });
  });

  it('updateStatus() mengubah status jika id nota ada', () => {
    expect(LaundryModel.updateStatus('WZ-1003', 'Dicuci')).toBe(true);
    expect(LaundryModel.getAll().find((p) => p.id === 'WZ-1003').status).toBe('Dicuci');
  });

  it('updateStatus() mengembalikan false jika id nota tidak ditemukan', () => {
    expect(LaundryModel.updateStatus('WZ-9999', 'Selesai')).toBe(false);
  });
});
