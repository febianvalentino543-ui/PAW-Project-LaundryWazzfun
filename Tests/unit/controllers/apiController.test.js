import { describe, it, expect, vi } from 'vitest';
const apiController = require('../../../controllers/apiController');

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
});
