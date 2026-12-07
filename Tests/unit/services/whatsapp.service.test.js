import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const { kirimPesan, driverAktif } = require('../../../services/whatsapp.service');

describe('services/whatsapp.service', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env.WA_DRIVER = 'simulasi';
    delete process.env.WA_FONNTE_TOKEN;
    delete process.env.WA_FONNTE_URL;
  });

  afterEach(() => {
    process.env.WA_DRIVER = 'simulasi';
    vi.unstubAllGlobals();
  });

  it('driver default simulasi mencetak pesan dan mengembalikan ok', async () => {
    const hasil = await kirimPesan('081234567890', 'Halo pelanggan');

    expect(driverAktif()).toBe('simulasi');
    expect(hasil).toMatchObject({ ok: true, provider: 'simulasi' });
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('6281234567890'));
    expect(console.log).toHaveBeenCalledWith('Halo pelanggan');
  });

  it('simulasi menolak nomor tidak valid tanpa melempar error', async () => {
    const hasil = await kirimPesan('0812', 'Halo');

    expect(hasil.ok).toBe(false);
    expect(hasil.alasan).toContain('10-15 digit');
  });

  it('menolak isi pesan kosong', async () => {
    const hasil = await kirimPesan('081234567890', '   ');
    expect(hasil.ok).toBe(false);
  });

  it('WA_DRIVER tidak dikenal menghasilkan kegagalan yang jelas', async () => {
    process.env.WA_DRIVER = 'pigeon';
    const hasil = await kirimPesan('081234567890', 'Halo');
    expect(hasil).toMatchObject({ ok: false });
    expect(hasil.alasan).toContain('tidak dikenal');
  });

  it('driver fonnte gagal rapi jika token belum diisi', async () => {
    process.env.WA_DRIVER = 'fonnte';
    const hasil = await kirimPesan('081234567890', 'Halo');
    expect(hasil.ok).toBe(false);
    expect(hasil.alasan).toContain('WA_FONNTE_TOKEN');
  });

  it('driver fonnte mengirim lewat API dan membaca status true', async () => {
    process.env.WA_DRIVER = 'fonnte';
    process.env.WA_FONNTE_TOKEN = 'token-uji';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: true, id: 'fonnte-1' })
    });
    vi.stubGlobal('fetch', fetchMock);

    const hasil = await kirimPesan('081234567890', 'Halo pelanggan');

    expect(hasil).toMatchObject({ ok: true, provider: 'fonnte', pesanId: 'fonnte-1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opsi] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.fonnte.com/send');
    expect(opsi.headers.Authorization).toBe('token-uji');
    expect(JSON.parse(opsi.body)).toMatchObject({ target: '6281234567890', message: 'Halo pelanggan' });
  });

  it('driver fonnte mengembalikan gagal saat API menolak', async () => {
    process.env.WA_DRIVER = 'fonnte';
    process.env.WA_FONNTE_TOKEN = 'token-uji';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ status: false, reason: 'token tidak valid' })
    }));

    const hasil = await kirimPesan('081234567890', 'Halo');

    expect(hasil).toMatchObject({ ok: false, provider: 'fonnte' });
    expect(hasil.alasan).toBe('token tidak valid');
  });

  it('driver fonnte tidak melempar saat koneksi gagal', async () => {
    process.env.WA_DRIVER = 'fonnte';
    process.env.WA_FONNTE_TOKEN = 'token-uji';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('koneksi putus')));

    const hasil = await kirimPesan('081234567890', 'Halo');

    expect(hasil.ok).toBe(false);
    expect(hasil.alasan).toContain('koneksi putus');
  });
});
