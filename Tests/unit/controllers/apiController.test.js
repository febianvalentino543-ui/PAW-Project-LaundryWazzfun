import { describe, it, expect, vi } from 'vitest';
const apiController = require('../../../controllers/apiController');
const LaundryModel = require('../../../models/laundryModel');

function createRes() {
  return { json: vi.fn() };
}

describe('apiController', () => {
  it('status() mengembalikan info aplikasi Wazzfun Laundry', () => {
    const res = createRes();

    apiController.status({}, res);

    const body = res.json.mock.calls[0][0];
    expect(body.status).toBe('ok');
    expect(body.aplikasi).toBe('Wazzfun Laundry');
    expect(typeof body.uptimeDetik).toBe('number');
    expect(body.waktuServer).toBeDefined();
  });

  it('pesanan() mengembalikan data dari LaundryModel beserta jumlahnya', () => {
    vi.spyOn(LaundryModel, 'getAll').mockReturnValue([{ id: 'WZ-1' }, { id: 'WZ-2' }]);
    const res = createRes();

    apiController.pesanan({}, res);

    expect(res.json).toHaveBeenCalledWith({
      sukses: true,
      jumlah: 2,
      data: [{ id: 'WZ-1' }, { id: 'WZ-2' }],
    });
  });
});
