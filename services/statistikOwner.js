const { Op } = require('sequelize');
const Pesanan = require('../models/pesanan');
const StatusLog = require('../models/statusLog');
const ChatLog = require('../models/chatLog');
const User = require('../models/user');
const { MODEL_NAME } = require('../config/gemini');
const { TARGET_M01_MS, TARGET_M02_MS } = require('../config/metrik');
const { STATUS } = require('./statusFlow');

const ZONA = 'Asia/Jakarta';

// Tiga pilihan filter periode. Semua batas dihitung pada zona Asia/Jakarta
// supaya "hari ini" berarti hari kalender WIB, bukan hari UTC server.
const PERIODE = Object.freeze({
    hari: { kode: 'hari', label: 'Hari ini', hari: 1 },
    '7h': { kode: '7h', label: '7 hari terakhir', hari: 7 },
    '30h': { kode: '30h', label: '30 hari terakhir', hari: 30 }
});

const PERIODE_DEFAULT = 'hari';

function normalisasiPeriode(nilai) {
    return Object.prototype.hasOwnProperty.call(PERIODE, nilai) ? nilai : PERIODE_DEFAULT;
}

function bagianTanggal(tanggal, opsi) {
    const waktu = tanggal instanceof Date ? tanggal : new Date(tanggal);
    if (!Number.isFinite(waktu.getTime())) return {};
    return new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: ZONA }, opsi))
        .formatToParts(waktu)
        .reduce((hasil, bagian) => {
            if (bagian.type !== 'literal') hasil[bagian.type] = bagian.value;
            return hasil;
        }, {});
}

function tanggalJakarta(tanggal) {
    const bagian = bagianTanggal(tanggal, { year: 'numeric', month: '2-digit', day: '2-digit' });
    return `${bagian.year}-${bagian.month}-${bagian.day}`;
}

// 00:00 WIB pada hari yang diminta. Jakarta tidak memakai DST, jadi offset tetap +07:00.
function awalHariJakarta(tanggal, mundurHari = 0) {
    const [tahun, bulan, hari] = tanggalJakarta(tanggal).split('-').map(Number);
    return new Date(Date.UTC(tahun, bulan - 1, hari - mundurHari, -7, 0, 0, 0));
}

function jamJakarta(tanggal) {
    const bagian = bagianTanggal(tanggal, { hour: '2-digit', hour12: false });
    return Number(bagian.hour) % 24;
}

function labelHari(tanggal) {
    return new Intl.DateTimeFormat('id-ID', { timeZone: ZONA, day: 'numeric', month: 'short' })
        .format(tanggal);
}

function daftarHari(mulai, jumlahHari) {
    const hasil = [];
    for (let i = 0; i < jumlahHari; i += 1) {
        const tanggal = new Date(mulai.getTime() + i * 86400000);
        hasil.push({ tanggal: tanggalJakarta(tanggal), label: labelHari(tanggal), jumlah: 0 });
    }
    return hasil;
}

function rataRata(nilai) {
    if (!nilai.length) return null;
    return Math.round(nilai.reduce((total, n) => total + n, 0) / nilai.length);
}

// Persentil nearest-rank: cukup untuk sampel kecil dashboard UMKM dan mudah diaudit.
function persentil(nilai, p) {
    if (!nilai.length) return null;
    const urut = [...nilai].sort((a, b) => a - b);
    const posisi = Math.ceil((p / 100) * urut.length) - 1;
    return urut[Math.max(0, Math.min(urut.length - 1, posisi))];
}

function persen(bagian, total) {
    if (!total) return null;
    return Math.round((bagian / total) * 1000) / 10;
}

function ambilWaktu(nilai) {
    const waktu = new Date(nilai).getTime();
    return Number.isFinite(waktu) ? waktu : null;
}

/**
 * Hitung seluruh metrik dashboard owner dari database.
 *
 * Definisi yang dipakai (semua bisa dilacak ke baris tabel):
 * - Pesanan masuk: Pesanan.createdAt di dalam periode.
 * - Pendapatan: jumlah Pesanan.totalHarga untuk pesanan pada periode itu.
 * - Pesanan selesai: pesanan periode itu yang punya StatusLog ke "Siap Diambil".
 * - Rata-rata waktu proses: Siap Diambil pertama dikurangi Pesanan.createdAt.
 * - M-01: rata-rata jeda Pesanan.createdAt ke StatusLog pertama oleh pegawai.
 * - M-02: rata-rata ChatLog.waktuResponsMs.
 */
async function hitungStatistik({ periode = PERIODE_DEFAULT, sekarang = new Date() } = {}) {
    const kode = normalisasiPeriode(periode);
    const opsi = PERIODE[kode];
    const mulai = awalHariJakarta(sekarang, opsi.hari - 1);
    const rentang = { [Op.gte]: mulai, [Op.lte]: sekarang };

    const [daftarPesanan, chatLogs, statusLogs, daftarPegawai] = await Promise.all([
        Pesanan.findAll({ where: { createdAt: rentang }, order: [['createdAt', 'ASC']] }),
        ChatLog.findAll({ where: { createdAt: rentang }, order: [['createdAt', 'ASC']] }),
        StatusLog.findAll({ where: { createdAt: rentang }, order: [['createdAt', 'ASC']] }),
        User.findAll({ where: { role: 'pegawai' }, order: [['nama', 'ASC']] })
    ]);

    const pesananById = new Map(daftarPesanan.map((pesanan) => [Number(pesanan.id), pesanan]));

    // ---------- KPI pesanan ----------
    const pendapatan = daftarPesanan.reduce(
        (total, pesanan) => total + (pesanan.totalHarga != null ? Number(pesanan.totalHarga) : 0),
        0
    );

    // Penyelesaian dihitung dari StatusLog pada periode, termasuk pesanan yang
    // dibuat sebelum periode. Pesanan lama itu diambil terpisah untuk mengukur durasi.
    const idSelesai = [...new Set(
        statusLogs
            .filter((log) => log.ke === STATUS.SIAP_DIAMBIL)
            .map((log) => Number(log.pesananId))
            .filter((id) => Number.isInteger(id))
    )];
    const idLuarPeriode = idSelesai.filter((id) => !pesananById.has(id));
    const pesananLuarPeriode = idLuarPeriode.length
        ? await Pesanan.findAll({ where: { id: idLuarPeriode } })
        : [];
    const semuaPesanan = new Map(pesananById);
    pesananLuarPeriode.forEach((pesanan) => semuaPesanan.set(Number(pesanan.id), pesanan));

    const logSelesai = new Map();
    const logPegawaiPertama = new Map();

    statusLogs.forEach((log) => {
        const pesananId = Number(log.pesananId);
        if (!semuaPesanan.has(pesananId)) return;

        if (log.userId != null && pesananById.has(pesananId) && !logPegawaiPertama.has(pesananId)) {
            logPegawaiPertama.set(pesananId, log);
        }

        if (log.ke === STATUS.SIAP_DIAMBIL && !logSelesai.has(pesananId)) {
            logSelesai.set(pesananId, log);
        }
    });

    const durasiProses = [...logSelesai.entries()]
        .map(([pesananId, log]) => {
            const masuk = ambilWaktu(semuaPesanan.get(pesananId).createdAt);
            const selesai = ambilWaktu(log.createdAt);
            return masuk != null && selesai != null ? selesai - masuk : null;
        })
        .filter((ms) => ms != null && ms >= 0);

    // ---------- M-01: respons pegawai setelah pesanan masuk ----------
    const responsPegawai = [...logPegawaiPertama.entries()]
        .map(([pesananId, log]) => {
            const masuk = ambilWaktu(pesananById.get(pesananId).createdAt);
            const diubah = ambilWaktu(log.createdAt);
            return masuk != null && diubah != null ? diubah - masuk : null;
        })
        .filter((ms) => ms != null && ms >= 0);

    // ---------- Chatbot ----------
    const waktuRespons = chatLogs
        .map((log) => Number(log.waktuResponsMs))
        .filter((ms) => Number.isFinite(ms) && ms >= 0);

    const totalChat = chatLogs.length;
    const jumlahDijawab = chatLogs.filter((log) => log.dijawab === true).length;
    const jumlahDieskalasi = chatLogs.filter((log) => log.dieskalasi === true).length;
    const jumlahError = chatLogs.filter((log) => Boolean(log.error)).length;
    const modelCadangan = chatLogs.filter(
        (log) => log.model && log.model !== 'guard' && log.model !== MODEL_NAME
    ).length;

    const perHari = daftarHari(mulai, opsi.hari);
    const petaHari = new Map(perHari.map((hari) => [hari.tanggal, hari]));
    const perJam = Array.from({ length: 24 }, (_, jam) => ({ jam, jumlah: 0 }));

    chatLogs.forEach((log) => {
        const binHari = petaHari.get(tanggalJakarta(log.createdAt));
        if (binHari) binHari.jumlah += 1;
        perJam[jamJakarta(log.createdAt)].jumlah += 1;
    });

    const puncak = perJam.reduce(
        (tertinggi, item) => (item.jumlah > tertinggi.jumlah ? item : tertinggi),
        perJam[0]
    );
    const jamTersibuk = puncak.jumlah > 0
        ? {
            jam: puncak.jam,
            jumlah: puncak.jumlah,
            label: `${String(puncak.jam).padStart(2, '0')}.00-${String((puncak.jam + 1) % 24).padStart(2, '0')}.00`
        }
        : null;

    // ---------- Performa pegawai ----------
    const hitungUpdate = new Map();
    statusLogs.forEach((log) => {
        if (log.userId == null) return;
        const userId = Number(log.userId);
        hitungUpdate.set(userId, (hitungUpdate.get(userId) || 0) + 1);
    });

    const performaPegawai = daftarPegawai
        .map((pegawai) => ({
            id: pegawai.id,
            nama: pegawai.nama,
            shift: pegawai.shift || '-',
            aktif: pegawai.aktif !== false,
            jumlahUpdate: hitungUpdate.get(Number(pegawai.id)) || 0
        }))
        .sort((a, b) => b.jumlahUpdate - a.jumlahUpdate || String(a.nama).localeCompare(String(b.nama), 'id'));

    const m01 = rataRata(responsPegawai);
    const m02 = rataRata(waktuRespons);

    return {
        periode: { kode, label: opsi.label, hari: opsi.hari },
        mulai,
        sekarang,
        kpi: {
            pesananMasuk: daftarPesanan.length,
            pendapatan,
            pesananSelesai: logSelesai.size,
            rataProsesMs: rataRata(durasiProses)
        },
        chat: {
            totalPercakapan: totalChat,
            rataResponsMs: rataRata(waktuRespons),
            p95ResponsMs: persentil(waktuRespons, 95),
            persenDijawab: persen(jumlahDijawab, totalChat),
            persenDieskalasi: persen(jumlahDieskalasi, totalChat),
            persenError: persen(jumlahError, totalChat),
            modelCadangan,
            modelUtama: MODEL_NAME,
            perHari,
            jamTersibuk
        },
        prd: {
            m01: {
                nilaiMs: m01,
                targetMs: TARGET_M01_MS,
                sampel: responsPegawai.length,
                lolos: m01 != null && m01 <= TARGET_M01_MS
            },
            m02: {
                nilaiMs: m02,
                targetMs: TARGET_M02_MS,
                sampel: waktuRespons.length,
                lolos: m02 != null && m02 <= TARGET_M02_MS
            }
        },
        performaPegawai
    };
}

module.exports = {
    PERIODE,
    PERIODE_DEFAULT,
    normalisasiPeriode,
    awalHariJakarta,
    tanggalJakarta,
    jamJakarta,
    hitungStatistik
};
