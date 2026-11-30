import { describe, it, expect, vi } from 'vitest';
const fs = require('fs');
const logger = require('../../../middlewares/logger');

// fs.appendFile di-mock supaya test tidak benar-benar menulis ke logs/logger.md

describe('logger.middleware', () => {
  it('mencatat method dan URL request ke logs/logger.md lalu memanggil next()', () => {
    const appendFile = vi.spyOn(fs, 'appendFile').mockImplementation(() => {});
    const next = vi.fn();

    logger({ method: 'POST', originalUrl: '/api/pesanan' }, {}, next);

    expect(appendFile).toHaveBeenCalledWith(
      expect.stringContaining('logger.md'),
      expect.stringMatching(/^- .+ \| POST \/api\/pesanan\n$/),
      expect.any(Function),
    );
    expect(next).toHaveBeenCalled();
  });

  it('menampilkan error di console jika gagal menulis log, request tetap lanjut', () => {
    vi.spyOn(fs, 'appendFile').mockImplementation((file, isi, callback) => callback(new Error('disk penuh')));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const next = vi.fn();

    logger({ method: 'GET', originalUrl: '/' }, {}, next);

    expect(consoleError).toHaveBeenCalledWith('Gagal menulis log:', expect.any(Error));
    expect(next).toHaveBeenCalled();
  });
});
