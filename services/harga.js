const { getPaket } = require('../config/paket');

const BERAT_MIN_KG = 0.1;
const BERAT_MAKS_KG = 100;

// Validasi berat hasil timbang. Mengembalikan { ok, beratKg, alasan }.
function validasiBerat(input) {
    if (input === null || input === undefined || input === '') {
        return { ok: false, alasan: 'Berat wajib diisi.' };
    }
    const teks = String(input).trim().replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(teks)) {
        return { ok: false, alasan: 'Berat harus angka dengan maksimal 2 angka di belakang koma.' };
    }
    const beratKg = Number(teks);
    if (beratKg < BERAT_MIN_KG) {
        return { ok: false, alasan: `Berat minimal ${BERAT_MIN_KG} kg.` };
    }
    if (beratKg > BERAT_MAKS_KG) {
        return { ok: false, alasan: `Berat maksimal ${BERAT_MAKS_KG} kg per nota.` };
    }
    return { ok: true, beratKg };
}

// Total harga dalam rupiah bulat. Hitung dalam satuan gram agar bebas galat float.
function hitungTotalHarga(kodePaket, beratKg) {
    const paket = getPaket(kodePaket);
    if (!paket) throw new Error(`Kode paket tidak dikenal: ${kodePaket}`);
    const gram = Math.round(Number(beratKg) * 1000);
    if (!Number.isFinite(gram) || gram <= 0) throw new Error('Berat tidak valid.');
    return Math.round((gram * paket.hargaPerKg) / 1000);
}

function hitungEstimasiSelesai(kodePaket, dari = new Date()) {
    const paket = getPaket(kodePaket);
    if (!paket) throw new Error(`Kode paket tidak dikenal: ${kodePaket}`);
    const hasil = new Date(dari.getTime());
    hasil.setDate(hasil.getDate() + paket.estimasiHari);
    return hasil;
}

module.exports = {
    BERAT_MIN_KG,
    BERAT_MAKS_KG,
    validasiBerat,
    hitungTotalHarga,
    hitungEstimasiSelesai
};
