const { getPaket } = require('../config/paket');

const STATUS = Object.freeze({
    MENUNGGU_TIMBANG: 'Menunggu Timbang',
    DITERIMA: 'Diterima',
    DICUCI: 'Sedang Dicuci',
    DISETRIKA: 'Sedang Disetrika',
    SIAP_DIAMBIL: 'Siap Diambil'
});

const ALUR_LIPAT = Object.freeze([
    STATUS.MENUNGGU_TIMBANG,
    STATUS.DITERIMA,
    STATUS.DICUCI,
    STATUS.SIAP_DIAMBIL
]);

const ALUR_SETRIKA = Object.freeze([
    STATUS.MENUNGGU_TIMBANG,
    STATUS.DITERIMA,
    STATUS.DICUCI,
    STATUS.DISETRIKA,
    STATUS.SIAP_DIAMBIL
]);

const PESAN_LIPAT = 'Pelanggan ini memilih Cuci Lipat, tidak ada proses setrika.';

// Daftar status berurutan sesuai paket. Kode tak dikenal: array kosong.
function alurStatus(kodePaket) {
    const paket = getPaket(kodePaket);
    if (!paket) return [];
    return [...(paket.setrika ? ALUR_SETRIKA : ALUR_LIPAT)];
}

function tolak(alasan) {
    return { ok: false, alasan };
}

/**
 * Cek apakah status pesanan boleh diubah ke statusBaru lewat endpoint status.
 * opsi.role: 'pegawai' | 'owner'. opsi.alasan: wajib untuk owner yang mundur.
 * Menunggu Timbang -> Diterima hanya lewat endpoint timbang, bukan di sini.
 */
function bolehUbah(pesanan, statusBaru, opsi = {}) {
    const { role = 'pegawai', alasan = '' } = opsi;

    if (!pesanan) return tolak('Pesanan tidak ditemukan.');

    const paket = getPaket(pesanan.kodePaket);
    if (!paket) return tolak('Paket pesanan tidak dikenal.');

    if (typeof statusBaru !== 'string' || !statusBaru.trim()) {
        return tolak('Status baru wajib diisi.');
    }

    if (statusBaru === STATUS.DISETRIKA && !paket.setrika) {
        return tolak(PESAN_LIPAT);
    }

    const alur = alurStatus(pesanan.kodePaket);
    const posLama = alur.indexOf(pesanan.status);
    const posBaru = alur.indexOf(statusBaru);

    if (posBaru === -1) return tolak(`Status "${statusBaru}" tidak dikenal.`);
    if (posLama === -1) return tolak(`Status saat ini "${pesanan.status}" tidak sesuai alur paket.`);
    if (posBaru === posLama) return tolak(`Pesanan sudah berstatus "${statusBaru}".`);

    if (pesanan.status === STATUS.MENUNGGU_TIMBANG) {
        return tolak('Pesanan belum ditimbang. Isi berat terlebih dahulu.');
    }

    const langkah = posBaru - posLama;

    if (langkah === 1) return { ok: true, alasan: null };

    if (langkah > 1) {
        return tolak(`Status hanya boleh maju satu langkah. Langkah berikutnya: "${alur[posLama + 1]}".`);
    }

    // Mundur
    if (role !== 'owner') {
        return tolak('Hanya owner yang boleh memundurkan status.');
    }
    if (langkah < -1) {
        return tolak('Koreksi hanya boleh mundur satu langkah.');
    }
    if (statusBaru === STATUS.MENUNGGU_TIMBANG) {
        return tolak('Status tidak bisa dikembalikan ke Menunggu Timbang.');
    }
    if (typeof alasan !== 'string' || alasan.trim().length < 5) {
        return tolak('Alasan koreksi wajib diisi (minimal 5 karakter).');
    }
    return { ok: true, alasan: null };
}

module.exports = {
    STATUS,
    ALUR_LIPAT,
    ALUR_SETRIKA,
    PESAN_LIPAT,
    alurStatus,
    bolehUbah
};
