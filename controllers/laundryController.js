const sequelize = require('../config/database');
const Pesanan = require('../models/pesanan');
const StatusLog = require('../models/statusLog');
const { getPaket, DAFTAR_KODE } = require('../config/paket');
const { STATUS, bolehUbah } = require('../services/statusFlow');
const { validasiBerat, hitungTotalHarga, hitungEstimasiSelesai } = require('../services/harga');
const { normalisasiWA } = require('../utils/whatsapp');
const {
    kirimNotifTimbang,
    kirimNotifSiapDiambil,
    notifTerakhirPerPesanan
} = require('../services/notifikasi.service');
const {
    formatNotifPesananBaru,
    formatNotifTimbang,
    formatNotifStatus
} = require('../services/telegram.service');
const telegramService = require('../services/telegram.service');
const pesananService = require('../services/pesanan.service');

const NAMA_MIN = 3;
const NAMA_MAKS = 100;
const CATATAN_MAKS = 500;

function parseId(raw) {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}

function gagal(res, kode, pesan) {
    return res.status(kode).json({ sukses: false, pesan });
}

// 1. READ: semua pesanan (GET /api/pesanan) — staf
exports.getAllPesanan = async (req, res) => {
    try {
        const daftarPesanan = await pesananService.getAllPesanan();

        // Papan monitoring meminta ?notif=1 untuk menampilkan ikon status notifikasi.
        // Panggilan lama tanpa parameter tetap mengembalikan bentuk data yang sama.
        if (!req.query || req.query.notif !== '1') {
            return res.status(200).json({ sukses: true, data: daftarPesanan });
        }

        let petaNotif = {};
        try {
            petaNotif = await notifTerakhirPerPesanan();
        } catch (error) {
            console.error('Gagal memuat status notifikasi:', error.message);
        }
        const data = daftarPesanan.map((pesanan) => {
            const isi = typeof pesanan.toJSON === 'function' ? pesanan.toJSON() : { ...pesanan };
            return { ...isi, notifTerakhir: petaNotif[pesanan.id] || null };
        });
        return res.status(200).json({ sukses: true, data });
    } catch (error) {
        console.error('Error saat mengambil data:', error);
        return gagal(res, 500, 'Gagal mengambil data dari database.');
    }
};

// 2. READ: detail pesanan (GET /api/pesanan/:id)
exports.getPesananById = async (req, res) => {
    try {
        const pesanan = await pesananService.getPesananById(req.params.id);
        if (!pesanan) return gagal(res, 404, 'Pesanan tidak ditemukan');
        return res.json({ sukses: true, data: pesanan });
    } catch (error) {
        console.error('Error fetching pesanan by id:', error);
        return gagal(res, 500, 'Gagal mengambil detail pesanan');
    }
};

// 3. CREATE (publik): hanya nama, WA, kodePaket, catatan. Harga & berat diabaikan dari client.
exports.createPesanan = async (req, res) => {
    try {
        const body = req.body || {};
        const nama = typeof body.customerName === 'string' ? body.customerName.trim() : '';
        if (nama.length < NAMA_MIN) {
            return gagal(res, 400, `Nama pelanggan minimal ${NAMA_MIN} karakter (sekarang ${nama.length}).`);
        }
        if (nama.length > NAMA_MAKS) {
            return gagal(res, 400, `Nama pelanggan maksimal ${NAMA_MAKS} karakter.`);
        }

        const wa = normalisasiWA(body.phone);
        if (!wa.ok) return gagal(res, 400, wa.alasan);

        const paket = getPaket(body.kodePaket);
        if (!paket) {
            return gagal(res, 400, `Paket tidak dikenal. Pilih salah satu: ${DAFTAR_KODE.join(', ')}.`);
        }

        const catatan = typeof body.catatan === 'string' ? body.catatan.trim() : '';
        if (catatan.length > CATATAN_MAKS) {
            return gagal(res, 400, `Catatan maksimal ${CATATAN_MAKS} karakter.`);
        }

        const pesananBaru = await sequelize.transaction(async (transaction) => {
            const pesanan = await Pesanan.create({
                customerName: nama,
                phone: wa.nomor,
                kodePaket: paket.kode,
                beratKg: null,
                totalHarga: null,
                estimasiSelesai: null,
                status: STATUS.MENUNGGU_TIMBANG,
                catatan
            }, { transaction });

            await StatusLog.create({
                pesananId: pesanan.id,
                dari: null,
                ke: STATUS.MENUNGGU_TIMBANG,
                userId: null
            }, { transaction });

            return pesanan;
        });

        telegramService.notifyAdmin(formatNotifPesananBaru(pesananBaru)).catch(err => {
            console.error('Gagal mengirim telegram pesanan baru:', err.message);
        });

        return res.status(201).json({
            sukses: true,
            pesan: 'Pesanan tercatat. Total harga dihitung setelah cucian ditimbang di outlet.',
            data: pesananBaru
        });
    } catch (error) {
        console.error('Error saat membuat pesanan:', error);
        return gagal(res, 500, 'Terjadi kesalahan pada server saat menyimpan data ke database.');
    }
};

// 4. TIMBANG (pegawai/owner): berat -> total & estimasi dihitung server -> status Diterima
exports.timbangPesanan = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (!id) return gagal(res, 400, 'ID pesanan tidak valid.');

        const berat = validasiBerat((req.body || {}).beratKg);
        if (!berat.ok) return gagal(res, 400, berat.alasan);

        const pesanan = await Pesanan.findByPk(id);
        if (!pesanan) return gagal(res, 404, 'Pesanan tidak ditemukan');

        if (pesanan.status !== STATUS.MENUNGGU_TIMBANG) {
            return gagal(res, 422, `Pesanan sudah ditimbang (status "${pesanan.status}").`);
        }
        if (!getPaket(pesanan.kodePaket)) {
            return gagal(res, 422, 'Paket pesanan tidak dikenal.');
        }

        const user = res.locals.user;
        const perubahan = {
            beratKg: berat.beratKg,
            totalHarga: hitungTotalHarga(pesanan.kodePaket, berat.beratKg),
            estimasiSelesai: hitungEstimasiSelesai(pesanan.kodePaket, new Date()),
            status: STATUS.DITERIMA,
            ditimbangOleh: user.id
        };

        const berhasil = await sequelize.transaction(async (transaction) => {
            // Syarat status lama di WHERE mencegah dua pegawai menimbang bersamaan.
            const [jumlah] = await Pesanan.update(perubahan, {
                where: { id, status: STATUS.MENUNGGU_TIMBANG },
                transaction
            });
            if (jumlah !== 1) return false;

            await StatusLog.create({
                pesananId: id,
                dari: STATUS.MENUNGGU_TIMBANG,
                ke: STATUS.DITERIMA,
                userId: user.id
            }, { transaction });
            return true;
        });

        if (!berhasil) {
            return gagal(res, 409, 'Pesanan baru saja diubah staf lain. Muat ulang halaman.');
        }

        // Notifikasi setelah transaksi commit. Kegagalan kirim tidak mengubah hasil timbang.
        await kirimNotifTimbang({
            id,
            customerName: pesanan.customerName,
            phone: pesanan.phone,
            kodePaket: pesanan.kodePaket,
            beratKg: perubahan.beratKg,
            totalHarga: perubahan.totalHarga,
            estimasiSelesai: perubahan.estimasiSelesai
        });

        telegramService.notifyAdmin(formatNotifTimbang({
            id,
            customerName: pesanan.customerName,
            beratKg: perubahan.beratKg,
            totalHarga: perubahan.totalHarga
        })).catch(err => {
            console.error('Gagal mengirim telegram timbang:', err.message);
        });

        return res.json({
            sukses: true,
            pesan: 'Berat tercatat. Total harga dan estimasi selesai sudah dihitung.',
            data: { id, kodePaket: pesanan.kodePaket, ...perubahan }
        });
    } catch (error) {
        console.error('Error saat menimbang pesanan:', error);
        return gagal(res, 500, 'Gagal menyimpan hasil timbang.');
    }
};

// 4b. PREVIEW HARGA (pegawai/owner): hitung total & estimasi tanpa menyimpan apa pun.
//     Dipakai bagian Kasir di beranda sebelum tombol "Simpan & Proses".
exports.previewHarga = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (!id) return gagal(res, 400, 'ID pesanan tidak valid.');

        const berat = validasiBerat((req.query || {}).beratKg);
        if (!berat.ok) return gagal(res, 400, berat.alasan);

        const pesanan = await Pesanan.findByPk(id);
        if (!pesanan) return gagal(res, 404, 'Pesanan tidak ditemukan');

        if (pesanan.status !== STATUS.MENUNGGU_TIMBANG) {
            return gagal(res, 422, `Pesanan sudah ditimbang (status "${pesanan.status}").`);
        }
        const paket = getPaket(pesanan.kodePaket);
        if (!paket) return gagal(res, 422, 'Paket pesanan tidak dikenal.');

        return res.json({
            sukses: true,
            data: {
                id,
                kodePaket: paket.kode,
                namaPaket: paket.nama,
                hargaPerKg: paket.hargaPerKg,
                beratKg: berat.beratKg,
                totalHarga: hitungTotalHarga(paket.kode, berat.beratKg),
                estimasiSelesai: hitungEstimasiSelesai(paket.kode, new Date())
            }
        });
    } catch (error) {
        console.error('Error saat menghitung preview harga:', error);
        return gagal(res, 500, 'Gagal menghitung harga.');
    }
};

// 5. UPDATE STATUS (pegawai/owner): divalidasi statusFlow, ditolak 422 + alasan
exports.updateStatusPesanan = async (req, res) => {
    try {
        const id = parseId(req.params.id);
        if (!id) return gagal(res, 400, 'ID pesanan tidak valid.');

        const { status, alasan } = req.body || {};
        const pesanan = await Pesanan.findByPk(id);
        if (!pesanan) return gagal(res, 404, 'Pesanan tidak ditemukan');

        const user = res.locals.user;
        const cek = bolehUbah(pesanan, status, { role: user.role, alasan });
        if (!cek.ok) return gagal(res, 422, cek.alasan);

        const statusLama = pesanan.status;
        const alasanBersih = typeof alasan === 'string' && alasan.trim() ? alasan.trim() : null;

        const berhasil = await sequelize.transaction(async (transaction) => {
            const [jumlah] = await Pesanan.update({ status }, {
                where: { id, status: statusLama },
                transaction
            });
            if (jumlah !== 1) return false;

            await StatusLog.create({
                pesananId: id,
                dari: statusLama,
                ke: status,
                userId: user.id,
                alasan: alasanBersih
            }, { transaction });
            return true;
        });

        if (!berhasil) {
            return gagal(res, 409, 'Status pesanan baru saja diubah staf lain. Muat ulang halaman.');
        }

        if (status === STATUS.SIAP_DIAMBIL) {
            // Setiap perubahan ke Siap Diambil dicatat, termasuk saat owner memundurkan
            // lalu memajukan lagi. Kegagalan kirim tidak menggagalkan update status.
            await kirimNotifSiapDiambil({
                id,
                customerName: pesanan.customerName,
                phone: pesanan.phone,
                kodePaket: pesanan.kodePaket,
                totalHarga: pesanan.totalHarga
            });
        }

        const namaPegawai = user ? (user.nama || user.username || 'Pegawai') : 'Sistem';
        telegramService.notifyAdmin(formatNotifStatus(pesanan, statusLama, status, namaPegawai)).catch(err => {
            console.error('Gagal mengirim telegram update status:', err.message);
        });

        return res.json({
            sukses: true,
            pesan: `Status pesanan #${id} menjadi "${status}".`,
            data: { id, dari: statusLama, status }
        });
    } catch (error) {
        console.error('Error updating status:', error);
        return gagal(res, 500, 'Gagal memperbarui status pesanan');
    }
};

// 6. DELETE (owner saja)
exports.deletePesanan = async (req, res) => {
    try {
        const pesanan = await Pesanan.findByPk(req.params.id);
        if (!pesanan) return gagal(res, 404, 'Pesanan tidak ditemukan');

        await pesanan.destroy();
        return res.json({
            sukses: true,
            pesan: `Pesanan #${req.params.id} berhasil dihapus dari database`
        });
    } catch (error) {
        console.error('Error deleting pesanan:', error);
        return gagal(res, 500, 'Gagal menghapus pesanan');
    }
};
