// Normalisasi nomor WhatsApp Indonesia ke format 62xxx.
// Input hanya boleh angka (spasi, strip, titik, tanda + di depan diabaikan sebagai pemisah).
// Hasil akhir 10-15 digit. Mengembalikan { ok, nomor, alasan }.
function normalisasiWA(input) {
    if (input === null || input === undefined) {
        return { ok: false, alasan: 'Nomor WhatsApp wajib diisi.' };
    }
    const mentah = String(input).trim();
    if (!mentah) return { ok: false, alasan: 'Nomor WhatsApp wajib diisi.' };

    const tanpaPemisah = mentah.replace(/^\+/, '').replace(/[\s.-]/g, '');
    if (!/^\d+$/.test(tanpaPemisah)) {
        return { ok: false, alasan: 'Nomor WhatsApp hanya boleh berisi angka.' };
    }

    let nomor = tanpaPemisah;
    if (nomor.startsWith('0')) nomor = '62' + nomor.slice(1);
    else if (nomor.startsWith('8')) nomor = '62' + nomor;

    if (!nomor.startsWith('62')) {
        return { ok: false, alasan: 'Nomor WhatsApp harus nomor Indonesia (awalan 08, 8, atau 62).' };
    }
    if (nomor.length < 10 || nomor.length > 15) {
        return { ok: false, alasan: `Nomor WhatsApp harus 10-15 digit (sekarang ${nomor.length} digit).` };
    }
    return { ok: true, nomor };
}

module.exports = { normalisasiWA };
