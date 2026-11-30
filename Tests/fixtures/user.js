module.exports = {
  validAdmin: {
    id: 1,
    username: 'umuh_admin',
    name: 'Umuh Muchtar',
    role: 'admin',
    password: '$2b$10$hashed-password-wazzfun',
  },
  loginPayload: {
    username: 'umuh_admin',
    password: 'password123',
  },
  sampleOrders: [
    {
      id: 1,
      trackingCode: 'WZF-001',
      customerName: 'Budi Santoso',
      serviceName: 'Cuci Komplit Reguler',
      weightKg: 3.5,
      status: 'Sedang Dicuci',
    },
    {
      id: 2,
      trackingCode: 'WZF-002',
      customerName: 'Siti Aminah',
      serviceName: 'Cuci Setrika Express',
      weightKg: 2.0,
      status: 'Selesai',
    },
  ],
};