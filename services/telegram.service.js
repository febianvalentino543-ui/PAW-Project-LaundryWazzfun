const bot = require('../config/telegram');
const { getAdminChatId } = require('../bot/admin');
const { sensorNomorWA, namaPaket } = require('./pesanan.service');

async function notifyAdmin(text) {
    const adminChatId = getAdminChatId();
    if (!bot || !adminChatId || typeof text !== 'string' || !text.trim()) {
        return { ok: false, alasan: 'Telegram bot atau adminChatId belum dikonfigurasi' };
    }

    try {
        await bot.sendMessage(adminChatId, text);
        return { ok: true };
    } catch (error) {
        return { ok: false, alasan: error.message };
    }
}

function formatNotifPesananBaru(pesanan) {
    return [
        'PESANAN BARU',
        '',
        `Nota: #WZ-${pesanan.id}`,
        `Pelanggan: ${pesanan.customerName || '-'}`,
        `WA: ${sensorNomorWA(pesanan.phone)}`,
        `Paket: ${namaPaket(pesanan.kodePaket)}`,
        `Catatan: ${pesanan.catatan || '-'}`,
        '',
        'Status: Menunggu Timbang'
    ].join('\n');
}

function formatNotifTimbang(pesanan) {
    return [
        'PESANAN DITIMBANG',
        `Nota: #WZ-${pesanan.id}`,
        `Pelanggan: ${pesanan.customerName || '-'}`,
        `Berat: ${pesanan.beratKg} kg`,
        `Total: Rp${Number(pesanan.totalHarga || 0).toLocaleString('id-ID')}`,
        `Status: Diterima`
    ].join('\n');
}

function formatNotifStatus(pesanan, dari, ke, namaPegawai) {
    return [
        'UPDATE STATUS',
        `Nota: #WZ-${pesanan.id}`,
        `Pelanggan: ${pesanan.customerName || '-'}`,
        `Status: ${dari || '-'} -> ${ke || '-'}`,
        `Diubah oleh: ${namaPegawai || 'Sistem'}`
    ].join('\n');
}

function formatNotifEskalasi(data) {
    const sumber = data.sumber || 'Sistem';
    return [
        'ESKALASI LAYANAN PELANGGAN',
        `Sumber: ${sumber}`,
        `Sesi: ${data.sesiId || '-'}`,
        `Nomor Nota: ${data.pesananId ? '#WZ-' + data.pesananId : '-'}`,
        `Alasan: ${data.alasan || '-'}`
    ].join('\n');
}

module.exports = {
    notifyAdmin,
    formatNotifPesananBaru,
    formatNotifTimbang,
    formatNotifStatus,
    formatNotifEskalasi
};
