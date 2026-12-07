import { describe, it, expect, vi } from 'vitest';
const fs = require('fs');
const logger = require('../../../middlewares/logger');

// fs.appendFile di-mock supaya test tidak benar-benar menulis ke logs/logger.md

// res palsu: menyimpan callback res.on('finish') agar bisa dipicu manual.
function createRes(statusCode = 200) {
  let finishCb;
  return {
    statusCode,
    on(event, cb) {
      if (event === 'finish') finishCb = cb;
    },
    triggerFinish() {
      finishCb();
    },
  };
}

describe('logger.middleware', () => {
  it('mencatat method, path, status, durasi, timestamp ke logs/logger.md dan console', () => {
    const appendFile = vi.spyOn(fs, 'appendFile').mockImplementation(() => {});
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    const next = vi.fn();
    const res = createRes(200);

    logger({ method: 'POST', originalUrl: '/api/pesanan', ip: '::1' }, res, next);

    expect(next).toHaveBeenCalled(); // request lanjut tanpa menunggu respons selesai
    expect(appendFile).not.toHaveBeenCalled(); // baru ditulis saat respons finish

    res.triggerFinish();

    expect(appendFile).toHaveBeenCalledWith(
      expect.stringContaining('logger.md'),
      expect.stringMatching(/^\| .+ \| POST \| \/api\/pesanan \| 200 \| \d+ ms \| ::1 \|\n$/),
      expect.any(Function),
    );
    expect(consoleLog).toHaveBeenCalled();
  });

  it('menampilkan error di console jika gagal menulis log, request tetap lanjut', () => {
    vi.spyOn(fs, 'appendFile').mockImplementation((file, isi, callback) => callback(new Error('disk penuh')));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const next = vi.fn();
    const res = createRes();

    logger({ method: 'GET', originalUrl: '/', ip: '::1' }, res, next);

    expect(next).toHaveBeenCalled();

    res.triggerFinish();

    expect(consoleError).toHaveBeenCalledWith('Gagal menulis log:', expect.any(Error));
  });
});
