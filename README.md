# Wazzfun Laundry

Aplikasi web manajemen laundry profesional untuk **Wazzfun Laundry** (Bandung, owner: Bpk. Umuh Muchtar), dikembangkan menggunakan pola arsitektur MVC dengan Node.js, Express, EJS, dan PostgreSQL.

## Fitur Utama

- **Portal Pelanggan (`/`)**: Beranda publik bagi pelanggan untuk melihat daftar paket layanan, mengecek status pesanan secara real-time via nomor nota atau nomor WhatsApp, serta melakukan pemesanan awal (order online) secara mandiri.
- **Portal Pegawai (`/pegawai`)**: Halaman khusus operasional pegawai (pilih shift & PIN). Pegawai dapat mengelola pesanan masuk, memperbarui berat cucian, mengubah status tahapan pengerjaan cucian (Diterima -> Dicuci -> Disetrika -> Siap Diambil -> Selesai), serta memanfaatkan asisten AI interaktif ("Wazzfun CS Bot").
- **Owner Dashboard (`/owner`)**: Halaman eksklusif pemilik usaha (login username & password) untuk memantau ringkasan statistik pendapatan/pesanan, rekapitulasi operasional, mengelola data pegawai, serta menghapus pesanan.
- **Integrasi Generative AI**: Chatbot berbasis Gemini API untuk menjawab pertanyaan pelanggan/pegawai seputar status pesanan dan layanan berdasarkan konteks data database aktual.
- **Notifikasi WhatsApp**: Pengiriman pesan otomatis status cucian via driver simulasi (tercatat di log database) maupun integrasi API Fonnte.

## Peran Pengguna (Role)

1. **Pelanggan (Guest)**: Tanpa autentikasi login. Mengakses halaman beranda untuk mengecek status pesanan dan mengirimkan data pesanan awal.
2. **Pegawai**: Autentikasi via nama/shift dan PIN. Mengakses halaman operasional (`/pegawai`) untuk memperbarui status dan berat cucian, serta menggunakan AI chatbot.
3. **Owner (Pemilik)**: Autentikasi via username dan password. Mengakses seluruh fitur sistem termasuk dashboard statistik, pengelolaan data pegawai, dan penghapusan pesanan.

## Teknologi

- **Backend**: Node.js, Express.js (v5)
- **View Engine**: EJS
- **Database & ORM**: PostgreSQL, Sequelize
- **Frontend Styling**: Tailwind CSS via CDN
- **AI & Integrasi**: `@google/generative-ai` (Gemini API)
- **Testing**: Vitest, Supertest, @vitest/coverage-v8

## Cara Instalasi

1. Pastikan **Node.js** dan **PostgreSQL** sudah terinstal di komputer Anda.
2. Clone repository ini dan masuk ke direktori proyek.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Salin file `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
5. Sesuaikan konfigurasi database PostgreSQL (`DB_NAME`, `DB_USER`, `DB_PASS`, `DB_HOST`, `DB_PORT`) serta kredensial lainnya di dalam file `.env`.
6. Buat database PostgreSQL sesuai nama pada `.env`.
7. Jalankan migrasi database dan seeding data awal:
   ```bash
   npm run migrate
   npm run seed
   ```

## Cara Menjalankan & Pengujian

- **Menjalankan Development Server (Nodemon)**:
  ```bash
  npm run dev
  ```
  Akses aplikasi melalui browser di `http://localhost:3000`.

- **Menjalankan Production Server**:
  ```bash
  npm start
  ```

- **Menjalankan Pengujian (Testing)**:
  ```bash
  npm run test              # Menjalankan seluruh test
  npm run test:unit         # Menjalankan unit test
  npm run test:integration  # Menjalankan integration test
  npm run test:coverage     # Menjalankan test beserta laporan code coverage
  ```

## Struktur Folder

```
Praktikum/
├── config/            # Konfigurasi aplikasi, database, dan katalog paket layanan
├── controllers/       # Logika pengatur alur request dan response (MVC)
├── logs/              # Berkas catatan sistem dan logger request
├── middlewares/       # Middleware aplikasi (autentikasi session, logger, validasi)
├── models/            # Model data Sequelize (Pesanan, Pegawai, User, dll.)
├── routes/            # Definisi routing halaman dan endpoint REST API
├── scripts/           # Skrip migrasi database dan seeder data awal
├── services/          # Layanan eksternal (Gemini AI, kalkulasi harga, WhatsApp)
├── tests/             # Kumpulan file unit testing dan integration testing (Vitest)
├── utils/             # Fungsi bantu (format WhatsApp, response helper)
├── views/             # Template tampilan EJS (beranda, pegawai, owner, partials)
├── tugas/             # Dokumentasi laporan tugas praktikum per minggu & aset gambar
├── app.js             # Konfigurasi utama aplikasi Express
├── server.js          # Entry point untuk menjalankan server HTTP & sinkronisasi DB
└── package.json       # Konfigurasi project dan dependencies
```

## Laporan Praktikum

Bukti tugas, dokumentasi, dan screenshot praktikum terdahulu dapat diakses pada tautan berikut:

- [Week 7 — Pembuatan Frontend](tugas/week7-tugas.md)
- [Week 8 — Integrasi Database & CRUD API](tugas/week8-tugas.md)
- [Week 9 — Integrasi Generative AI (Gemini)](tugas/week9-tugas.md)
- [Week 11 — Unit Testing & Integration Testing](tugas/week11-tugas.md)
- [Week 12 — Pengujian Keamanan Aplikasi](tugas/week12-tugas.md)
- [Week 13 — Evaluasi Integrasi AI Generatif](tugas/week13-tugas.md)
- [Week 14 — Integrasi Telegram Bot pada Aplikasi Web](tugas/week14-tugas.md)
