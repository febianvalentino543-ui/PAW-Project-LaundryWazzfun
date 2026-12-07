// Layanan pengiriman WhatsApp. Driver dipilih lewat WA_DRIVER di .env.
//   simulasi : pesan dicetak ke console, lalu dicatat sebagai NotifLog oleh services/notifikasi.service.js
//   fonnte   : kirim lewat API Fonnte (https://api.fonnte.com/send)
// Fungsi ini tidak pernah melempar error. Kegagalan dikembalikan sebagai { ok: false, alasan }
// supaya perubahan status pesanan tetap berhasil walau notifikasi gagal.
const { normalisasiWA } = require('../utils/whatsapp');

const FONNTE_URL = process.env.WA_FONNTE_URL || 'https://api.fonnte.com/send';

async function kirimSimulasi(nomor, teks) {
    console.log(`[WHATSAPP SIMULASI] Mengirim ke ${nomor}:`);
    console.log(teks);
    return { ok: true, provider: 'simulasi', pesanId: `SIM-${Date.now()}` };
}

async function kirimFonnte(nomor, teks) {
    const token = process.env.WA_FONNTE_TOKEN;
    if (!token) {
        return { ok: false, provider: 'fonnte', alasan: 'WA_FONNTE_TOKEN belum diisi di .env.' };
    }

    try {
        const respons = await fetch(FONNTE_URL, {
            method: 'POST',
            headers: {
                Authorization: token,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ target: nomor, message: teks, countryCode: '62' }),
            signal: AbortSignal.timeout(15000)
        });

        let data = {};
        try {
            data = await respons.json();
        } catch {
            data = {};
        }

        const diterima = data.status === true || data.status === 'true';
        if (!respons.ok || !diterima) {
            return {
                ok: false,
                provider: 'fonnte',
                alasan: data.reason || `Fonnte menolak pesan (HTTP ${respons.status}).`
            };
        }

        return { ok: true, provider: 'fonnte', pesanId: data.id || null };
    } catch (error) {
        const alasan = error.name === 'TimeoutError' || error.name === 'AbortError'
            ? 'Koneksi ke Fonnte melewati batas waktu.'
            : `Gagal menghubungi Fonnte: ${error.message}`;
        return { ok: false, provider: 'fonnte', alasan };
    }
}

function driverAktif() {
    return String(process.env.WA_DRIVER || 'simulasi').toLowerCase().trim();
}

async function kirimPesan(nomor, teks) {
    const norm = normalisasiWA(nomor);
    if (!norm.ok) {
        return { ok: false, alasan: norm.alasan };
    }
    if (typeof teks !== 'string' || !teks.trim()) {
        return { ok: false, alasan: 'Isi pesan WhatsApp kosong.' };
    }

    const driver = driverAktif();
    if (driver === 'simulasi') return kirimSimulasi(norm.nomor, teks);
    if (driver === 'fonnte') return kirimFonnte(norm.nomor, teks);

    return {
        ok: false,
        alasan: `WA_DRIVER "${driver}" tidak dikenal. Pilih "simulasi" atau "fonnte".`
    };
}

module.exports = { kirimPesan, kirimSimulasi, kirimFonnte, driverAktif };
