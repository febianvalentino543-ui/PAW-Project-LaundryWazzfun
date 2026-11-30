import { describe, it, expect, vi } from 'vitest';
const sendResponse = require('../../../utils/response');

describe('sendResponse', () => {
  it('mengembalikan status dan payload JSON default', () => {
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    sendResponse(res, { message: 'OK', data: { id: 1, status: 'Disetrika' } });

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      code: 200,
      success: true,
      message: 'OK',
      data: { id: 1, status: 'Disetrika' },
    });
  });

  it('menggunakan custom status dan success', () => {
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    sendResponse(res, { code: 400, success: false, message: 'Data tidak valid' });

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      code: 400,
      success: false,
      message: 'Data tidak valid',
      data: null,
    });
  });
});