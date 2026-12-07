const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);

module.exports = function (sequelizeInstance) {
    const cookieOptions = {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 12 * 60 * 60 * 1000 // 12 jam
    };

    // Saat test, pakai MemoryStore bawaan express-session agar pengujian tidak
    // membutuhkan koneksi database untuk menyimpan sesi.
    if (process.env.NODE_ENV === 'test') {
        return session({
            secret: process.env.SESSION_SECRET || 'wazzfun-session-secret-key',
            resave: false,
            saveUninitialized: false,
            cookie: cookieOptions
        });
    }

    const store = new SequelizeStore({
        db: sequelizeInstance,
        tableName: 'sessions',
        checkExpirationInterval: 15 * 60 * 1000, // 15 menit
        expiration: 12 * 60 * 60 * 1000        // 12 jam
    });

    // Buat tabel session jika belum ada.
    store.sync().catch((err) => {
        console.error('Gagal sinkronisasi tabel session:', err);
    });

    return session({
        secret: process.env.SESSION_SECRET || 'wazzfun-session-secret-key',
        store: store,
        resave: false,
        saveUninitialized: false,
        cookie: cookieOptions
    });
};