// Data contoh pesanan Wazzfun Laundry (mengikuti kolom model Sequelize `Pesanan`)
// Dipakai sebagai pengganti data database asli selama testing.
module.exports = {
  samplePesanan: [
    {
      id: 1,
      customerName: 'Budi Santoso',
      phone: '081234567890',
      service: 'Cuci Setrika Reguler',
      weightQty: '3',
      totalHarga: 24000,
      status: 'Sedang Dicuci',
      catatan: 'Jangan dicampur pakaian putih',
      createdAt: new Date('2026-11-30T02:00:00Z'),
    },
    {
      id: 2,
      customerName: 'Siti Aminah',
      phone: '6281987654321',
      service: 'Cuci Lipat Kiloan',
      weightQty: '5',
      totalHarga: 30000,
      status: 'Siap Diambil',
      catatan: '',
      createdAt: new Date('2026-11-30T03:15:00Z'),
    },
  ],

  // Body request POST /api/pesanan yang valid
  validPayload: {
    customerName: '  Andi Wijaya  ',
    phone: '085712344321',
    service: 'Cuci Satuan Premium',
    weightQty: 2,
    totalHarga: '45000',
    catatan: ' 1 Jas Hitam ',
  },
};
