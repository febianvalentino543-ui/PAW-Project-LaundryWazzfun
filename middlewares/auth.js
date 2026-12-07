const User = require('../models/user');

// Cek apakah request mengharapkan respons JSON (endpoint API / fetch).
function wantsJson(req) {
    return (
        req.path.startsWith('/api/') ||
        req.originalUrl.startsWith('/api') ||
        req.xhr ||
        (typeof req.headers.accept === 'string' && req.headers.accept.includes('json'))
    );
}

// Middleware untuk memasukkan data user ke res.locals & memeriksa session.
async function attachUser(req, res, next) {
    res.locals.user = null;
    if (req.session && req.session.userId) {
        try {
            const user = await User.findByPk(req.session.userId);
            if (user && user.aktif) {
                res.locals.user = {
                    id: user.id,
                    nama: user.nama,
                    username: user.username,
                    role: user.role,
                    shift: user.shift
                };
            } else {
                req.session.destroy(() => {});
            }
        } catch (err) {
            console.error('Error attaching user:', err);
        }
    }
    next();
}

// Memastikan user sudah login. Tamu diarahkan ke /login; API diberi 401 JSON.
function requireLogin(req, res, next) {
    if (!res.locals.user) {
        if (wantsJson(req)) {
            return res.status(401).json({
                sukses: false,
                pesan: 'Autentikasi diperlukan. Silakan login terlebih dahulu.'
            });
        }
        const nextUrl = encodeURIComponent(req.originalUrl || '/');
        return res.redirect(`/login?next=${nextUrl}`);
    }
    next();
}

// Memastikan user memiliki salah satu role yang diizinkan.
// Role salah: halaman 403, API 403 JSON.
function requireRole(...roles) {
    return (req, res, next) => {
        if (!res.locals.user) {
            if (wantsJson(req)) {
                return res.status(401).json({
                    sukses: false,
                    pesan: 'Autentikasi diperlukan. Silakan login terlebih dahulu.'
                });
            }
            const nextUrl = encodeURIComponent(req.originalUrl || '/');
            return res.redirect(`/login?next=${nextUrl}`);
        }

        if (!roles.includes(res.locals.user.role)) {
            if (wantsJson(req)) {
                return res.status(403).json({
                    sukses: false,
                    pesan: 'Akses ditolak. Role Anda tidak berwenang untuk aksi ini.'
                });
            }
            return res.status(403).render('403', {
                judul: '403 — Akses Ditolak',
                pesan: 'Halaman ini khusus Owner. Akun Anda tidak memiliki hak akses ke Dashboard Owner.'
            });
        }

        next();
    };
}

module.exports = { attachUser, requireLogin, requireRole, wantsJson };