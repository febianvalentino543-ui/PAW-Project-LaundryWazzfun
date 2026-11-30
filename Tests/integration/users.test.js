import { describe, it, expect, vi, beforeEach } from 'vitest';
const request = require('supertest');
const bcrypt = require('bcrypt');
const { Admin, Order } = require('../../models');
const { validAdmin, loginPayload } = require('../fixtures/users');
const app = require('../../app');

describe('Admin session lifecycle (Wazzfun Laundry)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('menjaga session admin untuk endpoint protected', async () => {
    const agent = request.agent(app);
    vi.spyOn(Admin, 'findOne').mockResolvedValue(validAdmin);
    vi.spyOn(bcrypt, 'compare').mockResolvedValue(true);
    vi.spyOn(Order, 'create').mockResolvedValue({
      id: 1,
      trackingCode: 'WZF-001',
      customerName: 'Budi Santoso',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 3.5,
      status: 'Sedang Dicuci',
    });

    await agent.post('/api/admin/login').send(loginPayload).expect(200);

    const response = await agent.post('/api/orders').send({
      customerName: 'Budi Santoso',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 3.5,
    });

    expect(response.status).toBe(201);
  });

  it('logout mengakhiri session admin', async () => {
    const agent = request.agent(app);
    vi.spyOn(Admin, 'findOne').mockResolvedValue(validAdmin);
    vi.spyOn(bcrypt, 'compare').mockResolvedValue(true);

    await agent.post('/api/admin/login').send(loginPayload).expect(200);
    await agent.post('/api/admin/logout').expect(200);

    const protectedResponse = await agent.post('/api/orders').send({
      customerName: 'Budi Santoso',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 3.5,
    });

    expect(protectedResponse.status).toBe(401);
  });
});