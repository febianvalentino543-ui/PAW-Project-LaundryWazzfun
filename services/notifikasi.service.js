// Notifikasi otomatis ke pelanggan. Tiap percobaan kirim selalu dicatat di NotifLog,
// baik berhasil (terkirim) maupun gagal, dan kegagalan tidak pernah dilempar ke pemanggil.
const NotifLog = require('../models/notifLog');
const { getPaket } = require('../config/paket');
const { normalisasiWA } = require('../utils/whatsapp');
const { kirimPesan } = require('./whatsapp.service');

function rupiah(nilai) {
    const angka = Number(nilai);
    if (nilai === null || nilai === undefined || !Number.isFinite(angka)) return 'belum dihitung';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

function tanggalJakarta(nilai) {
    if (!nilai) return 'belum ditentukan';
    return new Date(nilai).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

function namaPaket(kodePaket) {
    const paket = getPaket(kodePaket);
    return paket ? paket.nama : kodePaket;
}

function susunPesanTimbang(pesanan) {
    return [
        `Halo ${pesanan.customerName}, cucian Anda sudah ditimbang di Wazzfun Laundry.`,
        '',
        `Nomor nota: #WZ-${pesanan.id}`,
        `Paket: ${namaPaket(pesanan.kodePaket)}`,
        `Berat: ${Number(pesanan.beratKg)} kg`,
        `Total: ${rupiah(pesanan.totalHarga)}`,
        `Estimasi selesai: ${tanggalJakarta(pesanan.estimasiSelesai)}`,
        '',
        'Simpan pesan ini sebagai bukti nota. Terima kasih.'
    ].join('\n');
}

function susunPesanSiapDiambil(pesanan) {
    return [
        `Halo ${pesanan.customerName}, cucian Anda sudah SIAP DIAMBIL.`,
        '',
        `Nomor nota: #WZ-${pesanan.id}`,
        `Paket: ${namaPaket(pesanan.kodePaket)}`,
        `Total: ${rupiah(pesanan.totalHarga)}`,
        '',
        'Silakan ambil di Wazzfun Laundry pada jam operasional. Terima kasih.'
    ].join('\n');
}

// Kirim satu pesan lalu catat hasilnya. Selalu mengembalikan hasil, tidak pernah melempar.
async function kirimDanCatat(pesanan, isi) {
    const norm = normalisasiWA(pesanan.phone);
    const nomor = norm.ok ? norm.nomor : String(pesanan.phone || '');

    let hasil;
    try {
        hasil = await kirimPesan(nomor, isi);
    } catch (error) {
        hasil = { ok: false, alasan: error.message };
    }

    try {
        await NotifLog.create({
            pesananId: pesanan.id,
            nomor,
            isi,
            status: hasil.ok ? 'terkirim' : 'gagal',
            alasanGagal: hasil.ok ? null : (hasil.alasan || 'Tidak diketahui.')
        });
    } catch (error) {
        console.error(`[NOTIFIKASI] Gagal mencatat NotifLog pesanan #${pesanan.id}:`, error.message);
    }

    return hasil;
}

async function kirimNotifTimbang(pesanan) {
    try {
        return await kirimDanCatat(pesanan, susunPesanTimbang(pesanan));
    } catch (error) {
        console.error('[NOTIFIKASI] Notifikasi timbang gagal tanpa mengganggu proses:', error.message);
        return { ok: false, alasan: error.message };
    }
}

async function kirimNotifSiapDiambil(pesanan) {
    try {
        return await kirimDanCatat(pesanan, susunPesanSiapDiambil(pesanan));
    } catch (error) {
        console.error('[NOTIFIKASI] Notifikasi siap diambil gagal tanpa mengganggu proses:', error.message);
        return { ok: false, alasan: error.message };
    }
}

// Peta pesananId -> notif terakhir. Dipakai GET /api/pesanan?notif=1 untuk ikon di kartu.
async function notifTerakhirPerPesanan() {
    const daftar = await NotifLog.findAll({ order: [['createdAt', 'DESC']] });
    const peta = {};
    daftar.forEach((notif) => {
        if (!Object.prototype.hasOwnProperty.call(peta, notif.pesananId)) {
            peta[notif.pesananId] = {
                status: notif.status,
                nomor: notif.nomor,
                alasanGagal: notif.alasanGagal,
                createdAt: notif.createdAt
            };
        }
    });
    return peta;
}

module.exports = {
    susunPesanTimbang,
    susunPesanSiapDiambil,
    kirimNotifTimbang,
    kirimNotifSiapDiambil,
    notifTerakhirPerPesanan
};
