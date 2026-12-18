/**
 * Bot Telegram Tier: Parser & Validasi Perintah, serta Handler Lengkap.
 * Mock bot mendukung pendaftaran BANYAK handler per event (on / onText).
 * Nota: Module bot/admin, bot/handlers/* menggunakan path relative dari repo root.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
const path = require('path');

// ---- Utility helpers untuk membuat bot palsu ----
function createFakeBot() {
  const textHandlers = [];
  const eventHandlers = new Map();

  const bot = {
    onText(regex, handler) {
      textHandlers.push({ regex, handler });
    },
    on(event, handler) {
      if (!eventHandlers.has(event)) eventHandlers.set(event, []);
      eventHandlers.get(event).push(handler);
    },
    sendMessage: vi.fn().mockResolvedValue({}),
    sendChatAction: vi.fn().mockResolvedValue({}),
    // Helper test: tembak pesan pada semua handler 'message' yang terdaftar
    emitMessage(msg) {
      const handlers = eventHandlers.get('message') || [];
      return Promise.all(handlers.map(h => h(msg)));
    },
    // Helper test: tembak pesan untuk handler onText yang cocok
    async emitText(text, chatId) {
      const msg = {
        text,
        chat: { id: chatId },
        from: { id: chatId, first_name: 'Tester', username: 'tester' }
      };
      for (const { regex, handler } of textHandlers) {
        const match = text.match(regex);
        if (match) {
          await handler(msg, match);
        }
      }
    }
  };

  return bot;
}

// ---- Path loader dengan cache clear ----
function loadHandler(modulePath) {
  return require(path.resolve(__dirname, '../../../', modulePath));
}

describe('bot handlers (mock bot)', () => {
  const ADMIN_ID = 999001;
  const CUSTOMER_ID = 999002;
  const CUSTOMER_ID_2 = 999003;

  let fakeBot;
  let pesananService;
  let geminiService;
  let registerStartHandler;
  let registerPesananHandler;
  let registerCekHandler;
  let registerHariIniHandler;
  let registerMessageHandler;
  let registerChatHandler;

  beforeEach(() => {
    vi.resetModules();
    process.env.TELEGRAM_CHAT_ID = String(ADMIN_ID);
    delete process.env.ADMIN_TELEGRAM_CHAT_ID;

    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Setelah resetModules, ambil ulang modul-modul handler & service
    pesananService = require('../../../services/pesanan.service');
    geminiService = require('../../../services/gemini.service');

    registerStartHandler = require('../../../bot/handlers/start.handler');
    registerPesananHandler = require('../../../bot/handlers/pesanan.handler');
    registerCekHandler = require('../../../bot/handlers/cek.handler');
    registerHariIniHandler = require('../../../bot/handlers/hariini.handler');
    registerMessageHandler = require('../../../bot/handlers/message.handler');
    registerChatHandler = require('../../../bot/handlers/chat.handler');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.TELEGRAM_CHAT_ID;
    delete process.env.ADMIN_TELEGRAM_CHAT_ID;
  });

  function setupBot() {
    fakeBot = createFakeBot();
    registerStartHandler(fakeBot);
    registerPesananHandler(fakeBot);
    registerCekHandler(fakeBot);
    registerHariIniHandler(fakeBot);
    registerMessageHandler(fakeBot);
    registerChatHandler(fakeBot);
  }

  it('/start untuk admin menampilkan menu admin dengan daftar command', async () => {
    setupBot();
    await fakeBot.emitText('/start', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [chatId, text] = fakeBot.sendMessage.mock.calls[0];
    expect(chatId).toBe(ADMIN_ID);
    expect(text).toContain('Admin');
    expect(text).toContain('/pesanan');
    expect(text).toContain('/cek');
    expect(text).toContain('/hariini');
  });

  it('/start untuk pelanggan non-admin menampilkan sapaan dan contoh pelacakan nota', async () => {
    setupBot();
    await fakeBot.emitText('/start', CUSTOMER_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [chatId, text] = fakeBot.sendMessage.mock.calls[0];
    expect(chatId).toBe(CUSTOMER_ID);
    expect(text).toContain('Nomor Nota');
    expect(text).toContain('4 digit terakhir');
    expect(text).toContain('WZ-12');
  });

  it('/pesanan untuk admin mengirim daftar pesanan aktif', async () => {
    setupBot();
    vi.spyOn(pesananService, 'getPesananAktif').mockResolvedValue([
      { id: 5, customerName: 'Joko', kodePaket: 'REG_LIPAT', status: 'Menunggu Timbang' }
    ]);

    await fakeBot.emitText('/pesanan', ADMIN_ID);

    expect(pesananService.getPesananAktif).toHaveBeenCalledTimes(1);
    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [, text] = fakeBot.sendMessage.mock.calls[0];
    expect(text).toContain('#WZ-5');
    expect(text).toContain('Joko');
    expect(text).toContain('Reguler Cuci Lipat');
  });

  it('/pesanan untuk admin tanpa pesanan aktif', async () => {
    setupBot();
    vi.spyOn(pesananService, 'getPesananAktif').mockResolvedValue([]);

    await fakeBot.emitText('/pesanan', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledWith(ADMIN_ID, 'Tidak ada pesanan aktif.');
  });

  it('/pesanan oleh non-admin tidak dibalas dan tidak menyentuh DB', async () => {
    setupBot();
    const spy = vi.spyOn(pesananService, 'getPesananAktif').mockResolvedValue([]);

    await fakeBot.emitText('/pesanan', CUSTOMER_ID);

    expect(spy).not.toHaveBeenCalled();
    expect(fakeBot.sendMessage).not.toHaveBeenCalled();
  });

  it('/pesanan saat DB error mengirim pesan gagal tanpa throw', async () => {
    setupBot();
    vi.spyOn(pesananService, 'getPesananAktif').mockRejectedValue(new Error('koneksi putus'));

    await fakeBot.emitText('/pesanan', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [, text] = fakeBot.sendMessage.mock.calls[0];
    expect(text).toContain('Gagal');
  });

  it('/cek dengan nota valid menampilkan detail', async () => {
    setupBot();
    vi.spyOn(pesananService, 'getPesananById').mockResolvedValue({
      id: 12,
      customerName: 'Siti Rahma',
      kodePaket: 'EXP_SETRIKA',
      beratKg: 3.0,
      totalHarga: 36000,
      status: 'Proses Cuci',
      estimasiSelesai: new Date('2026-12-18T12:00:00Z')
    });

    await fakeBot.emitText('/cek 12', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [, text] = fakeBot.sendMessage.mock.calls[0];
    expect(text).toContain('Detail Pesanan #WZ-12');
    expect(text).toContain('Siti Rahma');
    expect(text).toContain('3 kg');
  });

  it('/cek dengan nota tidak ada menghasilkan pesan tidak ditemukan', async () => {
    setupBot();
    vi.spyOn(pesananService, 'getPesananById').mockResolvedValue(null);

    await fakeBot.emitText('/cek 999', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledWith(ADMIN_ID, 'Pesanan #WZ-999 tidak ditemukan.');
  });

  it('/cek dengan format salah (bukan angka) ditolak tanpa query DB', async () => {
    setupBot();
    const spy = vi.spyOn(pesananService, 'getPesananById');

    await fakeBot.emitText('/cek abc', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [, text] = fakeBot.sendMessage.mock.calls[0];
    expect(text).toContain('tidak ditemukan');
    expect(spy).not.toHaveBeenCalled();
  });

  it('/cek oleh non-admin tidak dibalas', async () => {
    setupBot();
    const spy = vi.spyOn(pesananService, 'getPesananById');

    await fakeBot.emitText('/cek 12', CUSTOMER_ID);

    expect(spy).not.toHaveBeenCalled();
    expect(fakeBot.sendMessage).not.toHaveBeenCalled();
  });

  it('/hariini untuk admin merangkum pesanan masuk dan omzet', async () => {
    setupBot();
    vi.spyOn(pesananService, 'getPesananHariIni').mockReturnValue({
      jumlahTotal: 2,
      perStatus: { 'Diterima': 1, 'Menunggu Timbang': 1 },
      omzet: 16000
    });

    await fakeBot.emitText('/hariini', ADMIN_ID);

    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [, text] = fakeBot.sendMessage.mock.calls[0];
    expect(text).toContain('Ringkasan Hari Ini');
    expect(text).toContain('Jumlah Pesanan Masuk: 2');
    expect(text).toContain('Rp16.000');
  });

  it('chat bebas diteruskan ke askGemini dengan sesiId telegram-<chatId>', async () => {
    setupBot();
    const id = 999101;
    const askSpy = vi.spyOn(geminiService, 'askGemini').mockResolvedValue({
      reply: 'Halo, ada yang bisa dibantu?'
    });

    const msg = {
      text: 'Jam buka laundry kapan?',
      chat: { id },
      from: { id, first_name: 'Tester' }
    };
    await fakeBot.emitMessage(msg);

    expect(askSpy).toHaveBeenCalledTimes(1);
    expect(askSpy).toHaveBeenCalledWith(
      'Jam buka laundry kapan?',
      expect.objectContaining({
        sesiId: `telegram-${id}`,
        teksIdentitas: 'Jam buka laundry kapan?',
        sumber: 'Bot Telegram'
      })
    );
    expect(fakeBot.sendMessage).toHaveBeenCalledWith(id, 'Halo, ada yang bisa dibantu?');
  });

  it('nota dan 4 digit WA dalam dua pesan terpisah digabung dalam teksIdentitas', async () => {
    setupBot();
    const id = 999102;
    const askSpy = vi.spyOn(geminiService, 'askGemini').mockResolvedValue({ reply: 'Baik, dicek.' });

    // Atur Date.now agar jeda antarpesan >= 3 detik dan masih dalam 30 menit
    const now = Date.now();
    const dateSpy = vi.spyOn(Date, 'now');
    dateSpy.mockReturnValue(now);

    await fakeBot.emitMessage({ text: 'Cek nota WZ-1', chat: { id }, from: { id } });
    dateSpy.mockReturnValue(now + 5000);
    await fakeBot.emitMessage({ text: '4 digit terakhir 7890', chat: { id }, from: { id } });

    expect(askSpy).toHaveBeenCalledTimes(2);
    const secondCallOpsi = askSpy.mock.calls[1][1];
    expect(secondCallOpsi.teksIdentitas).toContain('WZ-1');
    expect(secondCallOpsi.teksIdentitas).toContain('7890');
  });

  it('riwayat chat tidak tercampur antar chat id berbeda', async () => {
    setupBot();
    const idA = 999103;
    const idB = 999104;
    const askSpy = vi.spyOn(geminiService, 'askGemini').mockResolvedValue({ reply: 'Baik.' });

    const now = Date.now();
    const dateSpy = vi.spyOn(Date, 'now');
    dateSpy.mockReturnValue(now);

    await fakeBot.emitMessage({ text: 'Nota WZ-1', chat: { id: idA }, from: { id: idA } });
    dateSpy.mockReturnValue(now + 5000);
    await fakeBot.emitMessage({ text: 'Nota WZ-2', chat: { id: idB }, from: { id: idB } });

    const secondCallOpsi = askSpy.mock.calls[1][1];
    expect(secondCallOpsi.teksIdentitas).toContain('WZ-2');
    expect(secondCallOpsi.teksIdentitas).not.toContain('WZ-1');
  });

  it('jika askGemini melempar error, bot membalas pesan sopan', async () => {
    setupBot();
    const id = 999105;
    vi.spyOn(geminiService, 'askGemini').mockRejectedValue(new Error('API down'));

    await fakeBot.emitMessage({
      text: 'Halo apa kabar?',
      chat: { id },
      from: { id }
    });

    expect(fakeBot.sendMessage).toHaveBeenCalledWith(
      id,
      'Maaf, asisten Wazzfun sedang sibuk...'
    );
  });

  it('command asing (diawali /) tidak diteruskan ke AI', async () => {
    setupBot();
    const askSpy = vi.spyOn(geminiService, 'askGemini').mockResolvedValue({ reply: 'Tidak boleh.' });

    await fakeBot.emitMessage({
      text: '/tidakada',
      chat: { id: ADMIN_ID },
      from: { id: ADMIN_ID }
    });

    expect(askSpy).not.toHaveBeenCalled();
  });

  it('pesan lebih dari 500 karakter ditolak tanpa memanggil AI', async () => {
    setupBot();
    const id = 999106;
    const askSpy = vi.spyOn(geminiService, 'askGemini').mockResolvedValue({ reply: 'Tidak boleh.' });

    await fakeBot.emitMessage({
      text: 'a'.repeat(501),
      chat: { id },
      from: { id }
    });

    expect(askSpy).not.toHaveBeenCalled();
    expect(fakeBot.sendMessage).toHaveBeenCalledTimes(1);
    const [, text] = fakeBot.sendMessage.mock.calls[0];
    expect(text).toContain('terlalu panjang');
  });

  it('pesan beruntun kurang dari 3 detik ditahan dengan balasan tunggu', async () => {
    setupBot();
    const id = 999107;
    const askSpy = vi.spyOn(geminiService, 'askGemini').mockResolvedValue({ reply: 'Baik.' });
    const now = Date.now();
    const dateSpy = vi.spyOn(Date, 'now').mockReturnValue(now);

    await fakeBot.emitMessage({ text: 'Pesan satu', chat: { id }, from: { id } });
    dateSpy.mockReturnValue(now + 1000);
    await fakeBot.emitMessage({ text: 'Pesan dua', chat: { id }, from: { id } });

    expect(askSpy).toHaveBeenCalledTimes(1);
    const secondReply = fakeBot.sendMessage.mock.calls[1][1];
    expect(secondReply).toContain('tunggu beberapa detik');
  });
});
