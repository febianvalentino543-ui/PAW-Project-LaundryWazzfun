// App Express UNTUK TESTING.
//
// Memakai app.js ASLI langsung agar tidak ada duplikasi konfigurasi
// (view engine, parser, static, routes). app.js hanya menyusun app dan
// meng-export-nya; ia tidak memanggil app.listen() maupun sequelize.sync()
// (keduanya ada di server.js), jadi aman dipakai oleh supertest.
//
// Logger dinonaktifkan saat NODE_ENV=test di dalam app.js, sehingga pengujian
// tidak menulis ke logs/logger.md.
const app = require('../../app');

module.exports = app;
