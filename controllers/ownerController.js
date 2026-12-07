const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const User = require('../models/user');
const Eskalasi = require('../models/eskalasi');
const Pesanan = require('../models/pesanan');
const { STATUS_ESKALASI } = require('../models/eskalasi');
const statistikOwner = require('../services/statistikOwner');
const { TARGET_M01_MS, TARGET_M02_MS } = require('../config/metrik');

const SHIFT_VALID = ['Pagi', 'Siang', 'Malam'];
const NAMA_MIN = 3;
const NAMA_MAKS = 100;
const PIN_POLA = /^\d{4,6}$/;

function gagal(res, kode, pesan) {
    return res.status(kode).json({ sukses: false, pesan });
}

function parseId(raw) {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function sanitasiPegawai(user) {
    return {
        id: user.id,
        nama: user.nama,
        shift: user.shift || '-',
        aktif: user.aktif !== false
    };
}

function ringkasPesan(teks, maks = 140) {
    const bersih = String(teks || '').replace(/\s+/g, ' ').trim();
    if (bersih.length <= maks) return bersih;
    return `${bersih.slice(0, maks - 1)}\u2026`;
}

function tautanWhatsApp({ nama, pesananId, pesanUser, telepon }) {
    const nomor = String(telepon || '').replace(/\D/g, '');
    if (!nomor) return null;

    const sapa = nama ? `Halo ${nama}, ` : 'Halo, ';
    const nota = pesananId ? ` terkait pesanan #WZ-${pesananId}` : '';
    const teks = `${sapa}kami dari Wazzfun Laundry menindaklanjuti pesan Anda${nota}: "${ringkasPesan(pesanUser)}". Mohon tunggu kabar dari kami.`;
    return `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;
}

function statistikKosong(kodePeriode) {
    const kode = statistikOwner.normalisasiPeriode(kodePeriode);
    const opsi = statistikOwner.PERIODE[kode];
    const sekarang = new Date();
    const mulai = statistikOwner.awalHariJakarta(sekarang, opsi.hari - 1);
    const perHari = Array.from({ length: opsi.hari }, (_, i) => {
        const tanggal = new Date(mulai.getTime() + i * 86400000);
        return {
            tanggal: statistikOwner.tanggalJakarta(tanggal),
            label: new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }).format(tanggal),
            jumlah: 0
        };
    });

    return {
        periode: { kode, label: opsi.label, hari: opsi.hari },
        mulai,
        sekarang,
        kpi: { pesananMasuk: 0, pendapatan: 0, pesananSelesai: 0, rataProsesMs: null },
        chat: {
            totalPercakapan: 0,
            rataResponsMs: null,
            p95ResponsMs: null,
            persenDijawab: null,
            persenDieskalasi: null,
            persenError: null,
            modelCadangan: 0,
            modelUtama: null,
            perHari,
            jamTersibuk: null
        },
        prd: {
            m01: { nilaiMs: null, targetMs: TARGET_M01_MS, sampel: 0, lolos: false },
            m02: { nilaiMs: null, targetMs: TARGET_M02_MS, sampel: 0, lolos: false }
        },
        performaPegawai: []
    };
}

// GET /owner
exports.renderOwner = async (req, res) => {
    const kode = statistikOwner.normalisasiPeriode(req.query.periode);
    let statistik = statistikKosong(kode);
    let galat = false;
    let daftarEskalasi = [];
    let daftarPegawai = [];

    try {
        statistik = await statistikOwner.hitungStatistik({ periode: kode });

        const rentang = { [Op.gte]: statistik.mulai, [Op.lte]: statistik.sekarang };
        const [eskalasi, pegawai] = await Promise.all([
            // Eskalasi yang belum ditangani selalu tampil agar tidak tenggelam saat
            // owner memilih periode pendek. Yang sudah ditangani mengikuti periode.
            Eskalasi.findAll({
                where: {
                    [Op.or]: [
                        { status: STATUS_ESKALASI.BARU },
                        { createdAt: rentang }
                    ]
                },
                order: [['createdAt', 'DESC']],
                limit: 50
            }),
            User.findAll({ where: { role: 'pegawai' }, order: [['nama', 'ASC']] })
        ]);

        const pesananIds = [...new Set(eskalasi.map((item) => item.pesananId).filter(Boolean))];
        const pesananTerkait = pesananIds.length
            ? await Pesanan.findAll({ where: { id: pesananIds } })
            : [];
        const petaPesanan = new Map(pesananTerkait.map((pesanan) => [Number(pesanan.id), pesanan]));

        daftarEskalasi = eskalasi.map((item) => {
            const pesanan = item.pesananId ? petaPesanan.get(Number(item.pesananId)) : null;
            const nama = pesanan ? pesanan.customerName : null;
            const telepon = pesanan ? pesanan.phone : null;

            return {
                id: item.id,
                pesananId: item.pesananId,
                namaPelanggan: nama,
                telepon,
                pesanUser: item.pesanUser,
                alasan: item.alasan,
                status: item.status,
                createdAt: item.createdAt,
                ditanganiPada: item.ditanganiPada,
                tautanWA: tautanWhatsApp({
                    nama,
                    pesananId: item.pesananId,
                    pesanUser: item.pesanUser,
                    telepon
                })
            };
        });

        daftarPegawai = pegawai.map(sanitasiPegawai);
    } catch (err) {
        console.error('Gagal memuat dashboard owner:', err);
        galat = true;
    }

    return res.render('owner', {
        judul: 'Dashboard Owner - Wazzfun Laundry',
        statistik,
        daftarEskalasi,
        daftarPegawai,
        galat
    });
};

// GET /api/owner/statistik?periode=hari|7h|30h
exports.statistik = async (req, res) => {
    try {
        const data = await statistikOwner.hitungStatistik({ periode: req.query.periode });
        return res.json({ sukses: true, data });
    } catch (err) {
        console.error('Gagal menghitung statistik owner:', err);
        return gagal(res, 500, 'Gagal menghitung statistik dari database.');
    }
};

// PATCH /api/owner/eskalasi/:id/tangani
exports.tandaiEskalasi = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (!id) return gagal(res, 400, 'ID eskalasi tidak valid.');

        const eskalasi = await Eskalasi.findByPk(id);
        if (!eskalasi) return gagal(res, 404, 'Eskalasi tidak ditemukan.');

        if (eskalasi.status === STATUS_ESKALASI.DITANGANI) {
            return res.json({ sukses: true, pesan: 'Eskalasi ini sudah ditandai ditangani.' });
        }

        await eskalasi.update({
            status: STATUS_ESKALASI.DITANGANI,
            ditanganiOleh: res.locals.user.id,
            ditanganiPada: new Date()
        });

        return res.json({
            sukses: true,
            pesan: 'Eskalasi ditandai sudah ditangani.',
            data: { id, status: STATUS_ESKALASI.DITANGANI }
        });
    } catch (err) {
        console.error('Gagal menandai eskalasi:', err);
        return gagal(res, 500, 'Gagal menandai eskalasi ditangani.');
    }
};

// POST /api/owner/pegawai
exports.tambahPegawai = async (req, res) => {
    try {
        const body = req.body || {};
        const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
        const shift = typeof body.shift === 'string' ? body.shift.trim() : '';
        const pin = typeof body.pin === 'string' ? body.pin.trim() : String(body.pin || '');

        if (nama.length < NAMA_MIN || nama.length > NAMA_MAKS) {
            return gagal(res, 400, `Nama pegawai harus ${NAMA_MIN} sampai ${NAMA_MAKS} karakter.`);
        }
        if (!SHIFT_VALID.includes(shift)) {
            return gagal(res, 400, `Shift harus salah satu dari: ${SHIFT_VALID.join(', ')}.`);
        }
        if (!PIN_POLA.test(pin)) {
            return gagal(res, 400, 'PIN harus 4 sampai 6 digit angka.');
        }

        const sudahAda = await User.findOne({ where: { nama, role: 'pegawai' } });
        if (sudahAda) {
            return gagal(res, 409, 'Nama pegawai sudah terdaftar. Gunakan nama pembeda, misalnya nama lengkap.');
        }

        const pegawai = await User.create({
            nama,
            username: null,
            role: 'pegawai',
            shift,
            pinHash: await bcrypt.hash(pin, 10),
            passwordHash: null,
            aktif: true
        });

        return res.status(201).json({
            sukses: true,
            pesan: `Pegawai ${nama} ditambahkan.`,
            data: sanitasiPegawai(pegawai)
        });
    } catch (err) {
        console.error('Gagal menambah pegawai:', err);
        return gagal(res, 500, 'Gagal menambah pegawai ke database.');
    }
};

// PATCH /api/owner/pegawai/:id  { aktif: true|false }
exports.ubahStatusPegawai = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (!id) return gagal(res, 400, 'ID pegawai tidak valid.');

        const aktif = (req.body || {}).aktif;
        if (typeof aktif !== 'boolean') {
            return gagal(res, 400, 'Field aktif harus bernilai true atau false.');
        }

        const pegawai = await User.findByPk(id);
        if (!pegawai || pegawai.role !== 'pegawai') {
            return gagal(res, 404, 'Pegawai tidak ditemukan.');
        }

        await pegawai.update({ aktif });

        return res.json({
            sukses: true,
            pesan: aktif ? `${pegawai.nama} diaktifkan kembali.` : `${pegawai.nama} dinonaktifkan.`,
            data: {
                id: pegawai.id,
                nama: pegawai.nama,
                shift: pegawai.shift || '-',
                aktif
            }
        });
    } catch (err) {
        console.error('Gagal mengubah status pegawai:', err);
        return gagal(res, 500, 'Gagal mengubah status pegawai.');
    }
};

// POST /api/owner/pegawai/:id/reset-pin  { pin }
exports.resetPinPegawai = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (!id) return gagal(res, 400, 'ID pegawai tidak valid.');

        const pin = typeof (req.body || {}).pin === 'string'
            ? req.body.pin.trim()
            : String((req.body || {}).pin || '');
        if (!PIN_POLA.test(pin)) {
            return gagal(res, 400, 'PIN baru harus 4 sampai 6 digit angka.');
        }

        const pegawai = await User.findByPk(id);
        if (!pegawai || pegawai.role !== 'pegawai') {
            return gagal(res, 404, 'Pegawai tidak ditemukan.');
        }

        await pegawai.update({ pinHash: await bcrypt.hash(pin, 10) });

        return res.json({
            sukses: true,
            pesan: `PIN ${pegawai.nama} berhasil direset. Berikan PIN baru langsung kepada yang bersangkutan.`
        });
    } catch (err) {
        console.error('Gagal mereset PIN pegawai:', err);
        return gagal(res, 500, 'Gagal mereset PIN pegawai.');
    }
};
