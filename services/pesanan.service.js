const { Op } = require('sequelize');
const Pesanan = require('../models/pesanan');
const { getPaket } = require('../config/paket');

function rupiah(nilai) {
    const angka = Number(nilai);
    if (nilai === null || nilai === undefined || !Number.isFinite(angka)) return '-';
    return `Rp${angka.toLocaleString('id-ID')}`;
}

function tanggalJakarta(nilai) {
    if (!nilai) return '-';
    return new Date(nilai).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    });
}

function namaPaket(kodePaket) {
    const paket = getPaket(kodePaket);
    return paket ? paket.nama : (kodePaket || '-');
}

function sensorNomorWA(phone) {
    if (!phone) return '-';
    const s = String(phone);
    if (s.length <= 4) return s;
    const midStart = Math.floor((s.length - 4) / 2);
    const midEnd = midStart + 4;
    return s.slice(0, midStart) + '****' + s.slice(midEnd);
}

async function getAllPesanan() {
    return await Pesanan.findAll({ order: [['createdAt', 'DESC']] });
}

async function getPesananById(id) {
    const numericId = parseNota(id);
    if (!numericId) return null;
    return await Pesanan.findByPk(numericId);
}

async function getPesananAktif(batas = 10) {
    return await Pesanan.findAll({
        where: {
            status: { [Op.ne]: 'Siap Diambil' }
        },
        order: [['createdAt', 'DESC']],
        limit: batas
    });
}

async function getPesananHariIni() {
    const sekarangJakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
    const awalHari = new Date(sekarangJakarta.getFullYear(), sekarangJakarta.getMonth(), sekarangJakarta.getDate());

    const semua = await Pesanan.findAll({
        where: {
            createdAt: { [Op.gte]: awalHari }
        },
        order: [['createdAt', 'DESC']]
    });

    const jumlahTotal = semua.length;
    const perStatus = {};
    let omzet = 0;

    semua.forEach(p => {
        perStatus[p.status] = (perStatus[p.status] || 0) + 1;
        if (p.beratKg !== null && p.totalHarga !== null) {
            omzet += Number(p.totalHarga) || 0;
        }
    });

    return {
        jumlahTotal,
        perStatus,
        omzet,
        semua
    };
}

function parseNota(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim();
    const clean = s.replace(/[^0-9]/g, '');
    if (!clean) return null;
    const id = Number(clean);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function formatPesananListText(daftar) {
    if (!daftar || daftar.length === 0) {
        return 'Tidak ada pesanan aktif.';
    }
    const baris = daftar.map(p => `#WZ-${p.id} | ${p.customerName || '-'} | ${namaPaket(p.kodePaket)} | ${p.status}`);
    return ['Pesanan Aktif:', ...baris].join('\n');
}

function formatDetailPesananText(pesanan) {
    if (!pesanan) return 'Pesanan tidak ditemukan.';
    return [
        `Detail Pesanan #WZ-${pesanan.id}:`,
        `Pelanggan: ${pesanan.customerName || '-'}`,
        `Paket: ${namaPaket(pesanan.kodePaket)}`,
        `Berat: ${pesanan.beratKg !== null ? pesanan.beratKg + ' kg' : 'Belum ditimbang'}`,
        `Total: ${rupiah(pesanan.totalHarga)}`,
        `Status: ${pesanan.status || '-'}`,
        `Estimasi Selesai: ${tanggalJakarta(pesanan.estimasiSelesai)}`
    ].join('\n');
}

function formatRekapHariIniText(rekap) {
    const rincianStatus = Object.entries(rekap.perStatus)
        .map(([st, jml]) => `- ${st}: ${jml}`)
        .join('\n');

    return [
        'Ringkasan Hari Ini (Asia/Jakarta):',
        `Jumlah Pesanan Masuk: ${rekap.jumlahTotal}`,
        'Per Status:',
        rincianStatus || '- (Belum ada)',
        `Total Omzet (Sudah Ditimbang): ${rupiah(rekap.omzet)}`
    ].join('\n');
}

module.exports = {
    getAllPesanan,
    getPesananById,
    getPesananAktif,
    getPesananHariIni,
    parseNota,
    formatPesananListText,
    formatDetailPesananText,
    formatRekapHariIniText,
    sensorNomorWA,
    rupiah,
    tanggalJakarta,
    namaPaket
};
