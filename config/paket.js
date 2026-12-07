// Satu-satunya sumber katalog paket. Harga per kg dalam rupiah.
// estimasiHari dipakai server untuk menghitung estimasiSelesai (batas atas rentang).
const PAKET = Object.freeze({
  REG_LIPAT: Object.freeze({
    kode: 'REG_LIPAT',
    nama: 'Reguler Cuci Lipat',
    hargaPerKg: 7000,
    estimasiLabel: '2-3 hari',
    estimasiHari: 3,
    setrika: false
  }),
  REG_SETRIKA: Object.freeze({
    kode: 'REG_SETRIKA',
    nama: 'Reguler Cuci Setrika',
    hargaPerKg: 8000,
    estimasiLabel: '2-3 hari',
    estimasiHari: 3,
    setrika: true
  }),
  EXP_LIPAT: Object.freeze({
    kode: 'EXP_LIPAT',
    nama: 'Express Cuci Lipat',
    hargaPerKg: 9000,
    estimasiLabel: '1 hari',
    estimasiHari: 1,
    setrika: false
  }),
  EXP_SETRIKA: Object.freeze({
    kode: 'EXP_SETRIKA',
    nama: 'Express Cuci Setrika',
    hargaPerKg: 12000,
    estimasiLabel: '1 hari',
    estimasiHari: 1,
    setrika: true
  })
});

const DAFTAR_KODE = Object.freeze(Object.keys(PAKET));

// Paket yang diberi label "Paling laris" di beranda (ditentukan owner).
const PAKET_LARIS = 'REG_SETRIKA';

function getPaket(kode) {
  return typeof kode === 'string' && Object.prototype.hasOwnProperty.call(PAKET, kode)
    ? PAKET[kode]
    : null;
}

module.exports = { PAKET, DAFTAR_KODE, PAKET_LARIS, getPaket };
