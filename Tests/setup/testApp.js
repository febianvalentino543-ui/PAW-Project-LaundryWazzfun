// App Express KHUSUS TESTING.
//
// app.js asli tidak di-export dan langsung menjalankan app.listen() + sequelize.sync(),
// sehingga tidak bisa dipakai oleh supertest. File ini menyusun ulang app dengan
// konfigurasi yang SAMA seperti app.js (view engine, parser, static, routes),
// tetapi tanpa membuka port dan tanpa sinkronisasi database.
//
// PENTING: jika konfigurasi di app.js berubah (misal tambah middleware/route baru),
// samakan juga di file ini.
const express = require('express');
const path = require('path');
const routes = require('../../routes');

const ROOT = path.join(__dirname, '..', '..');

function createTestApp() {
  const app = express();

  // 1. View engine EJS (sama seperti app.js)
  app.set('view engine', 'ejs');
  app.set('views', path.join(ROOT, 'views'));

  // 2. Parser JSON & form
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // 3. Static files
  app.use(express.static(path.join(ROOT, 'public')));
  app.use(express.static(path.join(ROOT, 'views')));

  // 4. Logger sengaja TIDAK dipasang agar test tidak menulis ke logs/logger.md
  //    (logger sudah diuji terpisah di Tests/unit/utils/logger.middleware.test.js)

  // 5. Routing utama aplikasi (route, controller, middleware ASLI)
  app.use('/', routes);

  return app;
}

module.exports = createTestApp();
