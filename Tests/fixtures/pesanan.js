// Data contoh pesanan Wazzfun Laundry (mengikuti kolom model Sequelize `Pesanan`)
// Dipakai sebagai pengganti data database asli selama testing.
module.exports = {
  samplePesanan: [
    {
      id: 1,
      customerName: 'Budi Santoso',
      phone: '6281234567890',
      kodePaket: 'REG_SETRIKA',
      beratKg: '3.00',
      totalHarga: 24000,
      status: 'Sedang Dicuci',
      estimasiSelesai: new Date('2026-12-03T02:00:00Z'),
      ditimbangOleh: 2,
      catatan: 'Jangan dicampur pakaian putih',
      createdAt: new Date('2026-11-30T02:00:00Z'),
    },
    {
      id: 2,
      customerName: 'Siti Aminah',
      phone: '6281987654321',
      kodePaket: 'REG_LIPAT',
      beratKg: '5.00',
      totalHarga: 35000,
      status: 'Siap Diambil',
      estimasiSelesai: new Date('2026-12-03T03:15:00Z'),
      ditimbangOleh: 2,
      catatan: '',
      createdAt: new Date('2026-11-30T03:15:00Z'),
    },
  ],

  // Body request POST /api/pesanan yang valid (hanya field yang boleh dari pelanggan)
  validPayload: {
    customerName: '  Andi Wijaya  ',
    phone: '085712344321',
    kodePaket: 'REG_SETRIKA',
    catatan: ' 1 Jas Hitam ',
  },
};
