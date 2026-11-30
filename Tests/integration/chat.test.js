import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const Pesanan = require('../../models/pesanan');
const { genAI } = require('../../config/gemini');
const { samplePesanan } = require('../fixtures/pesanan');
const app = require('../setup/testApp');

// Alur yang diuji: POST /api/chat -> validateChatInput -> chat.controller
// -> gemini.service (cari pesanan di DB + panggil Gemini) -> response
// Database dan API Gemini di-mock, jadi tidak butuh internet / API key asli.

describe('POST /api/chat (CS Bot Wazzfun)', () => {
  beforeEach(() => {
    vi.spyOn(Pesanan, 'findAll').mockResolvedValue(samplePesanan);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('menolak pesan kosong sebelum sampai ke Gemini (400)', async () => {
    const getGenerativeModel = vi.spyOn(genAI, 'getGenerativeModel');

    const res = await request(app).post('/api/chat').send({ message: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('message wajib diisi');
    expect(getGenerativeModel).not.toHaveBeenCalled();
  });

  it('menolak pesan lebih dari 500 karakter (400)', async () => {
    const res = await request(app).post('/api/chat').send({ message: 'a'.repeat(501) });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('maksimal 500');
  });

  it('mengembalikan balasan AI dan menyertakan data pesanan dari database', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      response: { text: () => 'Cucian Kak Budi sedang dicuci ya.' },
    });
    const getGenerativeModel = vi
      .spyOn(genAI, 'getGenerativeModel')
      .mockReturnValue({ generateContent });

    const res = await request(app).post('/api/chat').send({ message: 'cek nota WZ-1' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reply).toBe('Cucian Kak Budi sedang dicuci ya.');
    // System instruction yang dikirim ke Gemini berisi data pesanan nota 1
    expect(getGenerativeModel.mock.calls[0][0].systemInstruction).toContain('Budi Santoso');
  });

  it('mengembalikan 429 jika kuota Gemini habis di semua model', async () => {
    vi.spyOn(genAI, 'getGenerativeModel').mockReturnValue({
      generateContent: vi.fn().mockRejectedValue(Object.assign(new Error('quota'), { status: 429 })),
    });

    const res = await request(app).post('/api/chat').send({ message: 'halo' });

    expect(res.status).toBe(429);
    expect(res.body.success).toBe(false);
  });
});
