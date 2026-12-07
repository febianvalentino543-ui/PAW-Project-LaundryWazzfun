const fs = require('fs');
const path = require('path');

// Folder logs ada di root proyek (sejajar dengan folder middlewares)
const logDir = path.join(__dirname, '..', 'logs');
const logFile = path.join(logDir, 'logger.md');

// Buat folder logs jika belum ada
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

// Header tabel dibuat sekali jika file log masih kosong/baru
if (!fs.existsSync(logFile) || fs.statSync(logFile).size === 0) {
    fs.writeFileSync(
        logFile,
        '# Log Request - Wazzfun Laundry\n\n| Waktu | Method | URL | Status | Durasi | IP |\n|---|---|---|---|---|---|\n'
    );
}

// Mencatat method, path, status code, durasi (ms), dan timestamp.
// Ditulis ke console DAN logs/logger.md setelah respons selesai (res.on('finish')).
const logger = (req, res, next) => {
    const mulai = Date.now();

    res.on('finish', () => {
        const timestamp = new Date().toISOString();
        const durasi = Date.now() - mulai;
        const statusCode = res.statusCode;
        const ip = req.ip || req.socket?.remoteAddress || '-';

        // 1. Ke console
        console.log(`[${timestamp}] ${req.method} ${req.originalUrl} ${statusCode} - ${durasi} ms`);

        // 2. Ke logs/logger.md (selaras dengan header tabel)
        const baris = `| ${timestamp} | ${req.method} | ${req.originalUrl} | ${statusCode} | ${durasi} ms | ${ip} |\n`;
        fs.appendFile(logFile, baris, (err) => {
            if (err) console.error('Gagal menulis log:', err);
        });
    });

    next();
};

module.exports = logger;
