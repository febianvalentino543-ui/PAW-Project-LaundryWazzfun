const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const User = require('../models/user');

// Daftar pegawai aktif untuk dropdown halaman login.
async function getPegawaiList() {
    try {
        return await User.findAll({
            where: { role: 'pegawai', aktif: true },
            attributes: ['id', 'nama', 'shift'],
            order: [['nama', 'ASC']]
        });
    } catch (err) {
        console.error('Gagal memuat daftar pegawai:', err);
        return [];
    }
}

function renderLogin(res, options = {}) {
    const { status = 200, error = null, pegawaiList = [], next = '' } = options;
    return res.status(status).render('login', {
        judul: 'Login — Wazzfun Laundry',
        error,
        pegawaiList,
        next
    });
}

// Rate limiter untuk POST /login: maksimal 5 percobaan gagal / 10 menit per IP.
const loginLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // login sukses tidak dihitung
    handler: async (req, res) => {
        const pegawaiList = await getPegawaiList();
        return renderLogin(res, {
            status: 429,
            error: 'Terlalu banyak percobaan login yang gagal. Silakan coba lagi setelah 10 menit.',
            pegawaiList,
            next: req.body && req.body.next ? req.body.next : ''
        });
    }
});

exports.loginLimiter = loginLimiter;

// GET /login — tampilkan halaman login dengan dua tab.
exports.renderLogin = async (req, res) => {
    const pegawaiList = await getPegawaiList();
    return renderLogin(res, {
        pegawaiList,
        next: typeof req.query.next === 'string' ? req.query.next : ''
    });
};

// Menentukan tujuan redirect yang aman (hanya path internal).
function safeNext(rawNext, fallback) {
    if (typeof rawNext === 'string' && rawNext.startsWith('/') && !rawNext.startsWith('//')) {
        return rawNext;
    }
    return fallback;
}

// POST /login — proses login Pegawai (nama+shift+PIN) atau Owner (username+password).
exports.processLogin = async (req, res) => {
    try {
        const { tab, pegawaiId, pin, username, password, next } = req.body;

        if (tab === 'owner') {
            const fallback = '/owner';

            if (!username || !password) {
                const pegawaiList = await getPegawaiList();
                return renderLogin(res, {
                    status: 400,
                    error: 'Username dan password owner wajib diisi.',
                    pegawaiList,
                    next
                });
            }

            const user = await User.findOne({
                where: { username: username.trim(), role: 'owner', aktif: true }
            });

            const cocok = user && user.passwordHash
                ? await bcrypt.compare(password, user.passwordHash)
                : false;

            if (!cocok) {
                const pegawaiList = await getPegawaiList();
                return renderLogin(res, {
                    status: 400,
                    error: 'Username atau password owner salah.',
                    pegawaiList,
                    next
                });
            }

            req.session.userId = user.id;
            return req.session.save(() => {
                res.redirect(safeNext(next, fallback));
            });
        }

        // Default: tab pegawai
        const fallback = '/pegawai';

        if (!pegawaiId || !pin) {
            const pegawaiList = await getPegawaiList();
            return renderLogin(res, {
                status: 400,
                error: 'Pilih nama pegawai dan masukkan PIN 4-6 digit.',
                pegawaiList,
                next
            });
        }

        const user = await User.findOne({
            where: { id: pegawaiId, role: 'pegawai', aktif: true }
        });

        const cocok = user && user.pinHash
            ? await bcrypt.compare(String(pin), user.pinHash)
            : false;

        if (!cocok) {
            const pegawaiList = await getPegawaiList();
            return renderLogin(res, {
                status: 400,
                error: 'PIN salah. Silakan coba lagi.',
                pegawaiList,
                next
            });
        }

        req.session.userId = user.id;
        return req.session.save(() => {
            res.redirect(safeNext(next, fallback));
        });
    } catch (err) {
        console.error('Error processing login:', err);
        const pegawaiList = await getPegawaiList();
        return renderLogin(res, {
            status: 500,
            error: 'Terjadi kesalahan pada server.',
            pegawaiList,
            next: req.body && req.body.next ? req.body.next : ''
        });
    }
};

// POST /logout — hapus session lalu kembali ke beranda.
exports.logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Error destroying session:', err);
        }
        res.clearCookie('connect.sid');
        res.redirect('/');
    });
};