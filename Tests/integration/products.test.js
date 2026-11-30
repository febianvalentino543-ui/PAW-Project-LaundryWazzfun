import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const bcrypt = require('bcrypt');
const { Admin, Order } = require('../../models');
const { validAdmin, loginPayload, sampleOrders } = require('../fixtures/users');
const app = require('../../app');

describe('Pesanan & Layanan Wazzfun Laundry API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/orders dapat diakses publik', async () => {
    vi.spyOn(Order, 'findAll').mockResolvedValue(sampleOrders);

    const response = await request(app).get('/api/orders');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
  });

  it('POST /api/orders menolak request tanpa login', async () => {
    const response = await request(app).post('/api/orders').send({
      customerName: 'Andi Wijaya',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 4,
    });

    expect(response.status).toBe(401);
  });

  it('POST /api/orders berhasil untuk admin yang login', async () => {
    const agent = request.agent(app);
    vi.spyOn(Admin, 'findOne').mockResolvedValue(validAdmin);
    vi.spyOn(bcrypt, 'compare').mockResolvedValue(true);
    vi.spyOn(Order, 'create').mockResolvedValue({
      id: 3,
      trackingCode: 'WZF-003',
      customerName: 'Andi Wijaya',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 4,
      status: 'Antrian',
    });

    await agent.post('/api/admin/login').send(loginPayload).expect(200);

    const response = await agent.post('/api/orders').send({
      customerName: 'Andi Wijaya',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 4,
    });

    expect(response.status).toBe(201);
    expect(response.body.data.customerName).toBe('Andi Wijaya');
  });
});