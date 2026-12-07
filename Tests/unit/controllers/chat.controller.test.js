import { describe, it, expect, vi, beforeEach } from 'vitest';
const Pesanan = require('../../../models/pesanan');
const ChatLog = require('../../../models/chatLog');
const Eskalasi = require('../../../models/eskalasi');
const { genAI } = require('../../../config/gemini');
const { chat } = require('../../../controllers/chat.controller');

// Catatan: chat.controller mengambil askGemini lewat destructuring, jadi
// askGemini tidak bisa di-spy langsung. Yang di-mock adalah lapisan di bawahnya:
// Pesanan.findAll (database), ChatLog/Eskalasi (database), dan genAI.getGenerativeModel (API Gemini).

function createRes() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn() };
}

function mockGeminiGagal(error) {
  vi.spyOn(genAI, 'getGenerativeModel').mockReturnValue({
    generateContent: vi.fn().mockRejectedValue(error),
  });
}

const balasanJson = (objek) => JSON.stringify(objek);

describe('chat.controller', () => {
  beforeEach(() => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue([]);
    vi.spyOn(ChatLog, 'create').mockResolvedValue({ id: 10 });
    vi.spyOn(Eskalasi, 'create').mockResolvedValue({ id: 20 });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('mengembalikan balasan AI jika berhasil', async () => {
    vi.spyOn(genAI, 'getGenerativeModel').mockReturnValue({
      generateContent: vi.fn().mockResolvedValue({
        response: { text: () => balasanJson({ reply: 'Halo kak!', eskalasi: false, alasan: null }) },
      }),
    });
    const res = createRes();

    await chat({ body: { message: 'Halo' }, sessionID: 'ses-1' }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0].data).toEqual({ reply: 'Halo kak!', eskalasi: false });
    expect(ChatLog.create).toHaveBeenCalledWith(expect.objectContaining({ sesiId: 'ses-1' }));
  });

  const kasusError = [
    ['timeout (AbortError)', Object.assign(new Error('aborted'), { name: 'GoogleGenerativeAIAbortError' }), 504, 'terlalu lama'],
    ['kuota habis (429)', Object.assign(new Error('quota'), { status: 429 }), 429, 'kuota habis'],
    ['overload (503)', Object.assign(new Error('overloaded'), { status: 503 }), 503, 'overload'],
    ['API key ditolak (403)', Object.assign(new Error('forbidden'), { status: 403 }), 500, 'API key'],
    ['pesan API key tidak valid', new Error('API key not valid'), 500, 'API key'],
    ['model tidak ditemukan (404)', Object.assign(new Error('not found'), { status: 404 }), 500, 'model tidak ditemukan'],
    ['error lain', new Error('unknown'), 500, 'Gagal menghubungi AI'],
  ];

  it.each(kasusError)('memetakan error %s ke status %i', async (_, error, kodeHttp, potonganPesan) => {
    mockGeminiGagal(error);
    const res = createRes();

    await chat({ body: { message: 'Halo' }, sessionID: 'ses-1' }, res);

    expect(res.status).toHaveBeenCalledWith(kodeHttp);
    expect(res.json.mock.calls[0][0].success).toBe(false);
    expect(res.json.mock.calls[0][0].message).toContain(potonganPesan);
    expect(ChatLog.create).toHaveBeenCalledWith(expect.objectContaining({ dijawab: false }));
  });
});
