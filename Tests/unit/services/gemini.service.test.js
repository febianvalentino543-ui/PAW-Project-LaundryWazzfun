import { describe, it, expect, vi, beforeEach } from 'vitest';
const { Order } = require('../../../models');
const { genAI, MODEL_NAME } = require('../../../config/gemini');
const {
  buildSystemInstruction,
  askGemini,
} = require('../../../services/gemini.service');

describe('gemini.service (Wazzfun CS Bot)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('membangun instruksi sistem dari data layanan dan pesanan laundry', async () => {
    vi.spyOn(Order, 'findAll').mockResolvedValue([
      {
        customerName: 'rafi',
        serviceName: 'Pakaian - Reguler Cuci Setrika',
        pricePerKg: 8_000,
        status: 'Diterima',
      },
    ]);

    const instruction = await buildSystemInstruction();

    expect(instruction).toContain('Reguler Cuci Setrika');
    expect(instruction).toContain('Rp8.000');
    expect(instruction).toContain('Diterima');
  });

  it('mengirim pesan dan mengembalikan teks balasan chatbot', async () => {
    vi.spyOn(Order, 'findAll').mockResolvedValue([]);
    const generateContent = vi.fn().mockResolvedValue({
      response: { text: () => 'Halo! Pesanan cucian kamu sedang diproses di Wazzfun Laundry.' },
    });
    const getGenerativeModel = vi.spyOn(genAI, 'getGenerativeModel').mockReturnValue({
      generateContent,
    });

    const reply = await askGemini('Cek status cucian nomor 083344556677');

    expect(getGenerativeModel).toHaveBeenCalledWith(
      expect.objectContaining({ model: MODEL_NAME, systemInstruction: expect.any(String) }),
    );
    expect(generateContent).toHaveBeenCalledWith('Cek status cucian nomor 083344556677');
    expect(reply).toContain('Wazzfun Laundry');
  });
});