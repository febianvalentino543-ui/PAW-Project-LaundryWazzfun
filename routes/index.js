const express = require('express');
const router = express.Router();
const laundryController = require('../controllers/laundryController');
const authController = require('../controllers/authController');
const ownerController = require('../controllers/ownerController');
const { requireLogin, requireRole } = require('../middlewares/auth');
const { PAKET, DAFTAR_KODE, PAKET_LARIS } = require('../config/paket');
const { alurStatus, STATUS, ALUR_SETRIKA, PESAN_LIPAT } = require('../services/statusFlow');
const { getToko } = require('../config/toko');

// Kolom papan kanban /pegawai. ALUR_SETRIKA adalah alur terpanjang, jadi memuat
// semua status yang mungkin. Paket lipat hanya tidak memakai kolom "Sedang Disetrika".
const URUTAN_STATUS = [...ALUR_SETRIKA];

// Katalog + alur status per paket untuk view pegawai (tombol hanya langkah yang sah).
function dataKatalogView() {
    const alurPerPaket = {};
    DAFTAR_KODE.forEach((kode) => { alurPerPaket[kode] = alurStatus(kode); });
    return {
        katalogPaket: PAKET,
        alurPerPaket,
        urutanStatus: URUTAN_STATUS,
        pesanLipat: PESAN_LIPAT
    };
}

// ==========================================
// A. RUTE AUTENTIKASI
// ==========================================
router.get('/login', authController.renderLogin);
router.post('/login', authController.loginLimiter, authController.processLogin);
router.post('/logout', authController.logout);

// ==========================================
// B. RUTE HALAMAN VIEWS (EJS)
// ==========================================
// Beranda: tamu hanya melihat form pelanggan. Staf (pegawai/owner) juga mendapat
// bagian Kasir berisi pesanan "Menunggu Timbang".
router.get('/', async (req, res) => {
    const user = res.locals.user;
    const isStaf = Boolean(user && (user.role === 'pegawai' || user.role === 'owner'));

    let antrean = [];
    let antreanGagal = false;
    if (isStaf) {
        try {
            const Pesanan = require('../models/pesanan');
            antrean = await Pesanan.findAll({
                where: { status: STATUS.MENUNGGU_TIMBANG },
                order: [['createdAt', 'ASC']]
            });
        } catch (err) {
            console.error('Gagal memuat antrean timbang:', err);
            antreanGagal = true;
        }
    }

    const toko = getToko();
    res.render('index', {
        namaToko: toko.nama,
        judul: 'Wazzfun Laundry | Laundry kiloan express di Bandung',
        toko,
        katalogPaket: PAKET,
        paketLaris: PAKET_LARIS,
        isStaf,
        antrean,
        antreanGagal
    });
});

router.get('/pegawai', requireRole('pegawai', 'owner'), async (req, res) => {
    try {
        const Pesanan = require('../models/pesanan');
        const daftarPesanan = await Pesanan.findAll({ order: [['createdAt', 'DESC']] });

        res.render('pegawai', {
            namaToko: 'Wazzfun Laundry',
            judul: 'Portal Pegawai - Wazzfun Laundry',
            pesanan: daftarPesanan,
            pesananGagal: false,
            ...dataKatalogView()
        });
    } catch (err) {
        console.error('Gagal memuat halaman pegawai:', err);
        // Papan tetap dirender: kolom kosong plus pesan error, bukan halaman putih.
        res.render('pegawai', {
            namaToko: 'Wazzfun Laundry',
            judul: 'Portal Pegawai',
            pesanan: [],
            pesananGagal: true,
            ...dataKatalogView()
        });
    }
});

router.get('/owner', requireRole('owner'), ownerController.renderOwner);


// Halaman contoh fondasi desain. Sementara, dihapus di fase 9.
router.get('/design-preview', (req, res) => {
    res.render('design-preview', {
        namaToko: 'Wazzfun Laundry',
        judul: 'Design Preview: Fondasi Desain Wazzfun Laundry',
        user: null,
        activePath: '/design-preview'
    });
});


// ==========================================
// C. ENDPOINT REST API CRUD (Sesuai Modul & Role)
// ==========================================
router.get('/api/pesanan', requireRole('pegawai', 'owner'), laundryController.getAllPesanan);             // READ (All) — staf
router.get('/api/pesanan/:id/preview-harga', requireRole('pegawai', 'owner'), laundryController.previewHarga); // PREVIEW HARGA kasir (tidak menyimpan)
router.get('/api/pesanan/:id', laundryController.getPesananById);       // READ (Detail) — publik untuk cek status pelanggan
router.post('/api/pesanan', laundryController.createPesanan);           // CREATE (Pelanggan boleh membuat pesanan awal)
router.patch('/api/pesanan/:id/timbang', requireRole('pegawai', 'owner'), laundryController.timbangPesanan); // TIMBANG PESANAN
router.patch('/api/pesanan/:id/status', requireRole('pegawai', 'owner'), laundryController.updateStatusPesanan); // UPDATE STATUS (statusFlow)
router.delete('/api/pesanan/:id', requireRole('owner'), laundryController.deletePesanan);     // DELETE (Hanya owner)

// ==========================================
// D. ENDPOINT DASHBOARD OWNER (statistik & kelola pegawai)
// ==========================================
router.get('/api/owner/statistik', requireRole('owner'), ownerController.statistik);
router.patch('/api/owner/eskalasi/:id/tangani', requireRole('owner'), ownerController.tandaiEskalasi);
router.post('/api/owner/pegawai', requireRole('owner'), ownerController.tambahPegawai);
router.patch('/api/owner/pegawai/:id', requireRole('owner'), ownerController.ubahStatusPegawai);
router.post('/api/owner/pegawai/:id/reset-pin', requireRole('owner'), ownerController.resetPinPegawai);

// Rute API tambahan: /api/chat dan /api/status
router.use('/api', require('./api'));

module.exports = router;