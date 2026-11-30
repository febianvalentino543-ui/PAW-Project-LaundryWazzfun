import { describe, it, expect, vi, beforeEach } from 'vitest';
const { Order } = require('../../../models');
const {
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
} = require('../../../controllers/product.controller');

function createRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe('product/order.controller (Wazzfun Laundry)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('mengambil daftar pesanan laundry', async () => {
    const findAll = vi.spyOn(Order, 'findAll').mockResolvedValue([
      { id: 5, customerName: 'zayn', status: 'Diterima' },
    ]);
    const res = createRes();

    await getProducts({}, res);

    expect(findAll).toHaveBeenCalledWith({ order: [['createdAt', 'DESC']] });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('menolak pesanan tanpa nama pelanggan atau berat/harga', async () => {
    const res = createRes();
    await addProduct({ body: { note: 'Tanpa data wajib' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('menambahkan pesanan laundry dengan status default Diterima', async () => {
    const order = {
      id: 6,
      customerName: 'zayn',
      serviceName: 'Pakaian - Reguler Cuci Setrika',
      weightKg: 3,
      price: 24_000,
      status: 'Diterima',
    };
    const create = vi.spyOn(Order, 'create').mockResolvedValue(order);
    const res = createRes();

    await addProduct(
      {
        body: {
          customerName: 'zayn',
          serviceName: 'Pakaian - Reguler Cuci Setrika',
          weightKg: 3,
          price: 24_000,
        },
      },
      res,
    );

    expect(create).toHaveBeenCalledWith({
      customerName: 'zayn',
      serviceName: 'Pakaian - Reguler Cuci Setrika',
      weightKg: 3,
      price: 24_000,
      status: 'Diterima',
    });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('mengembalikan 404 saat update status pesanan tidak ditemukan', async () => {
    vi.spyOn(Order, 'findByPk').mockResolvedValue(null);
    const res = createRes();

    await updateProduct({ params: { id: '99' }, body: { status: 'Dicuci' } }, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('menghapus data pesanan yang ditemukan', async () => {
    const destroy = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(Order, 'findByPk').mockResolvedValue({ id: 1, destroy });
    const res = createRes();

    await deleteProduct({ params: { id: '1' } }, res);

    expect(destroy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });
});