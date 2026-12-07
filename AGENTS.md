# Wazzfun Laundry — Konteks Proyek

Aplikasi web untuk Wazzfun Laundry (UMKM laundry di Bandung, owner: Bpk. Umuh Muchtar).
Tugas kuliah PAW: wajib Node.js + Express, EJS, Tailwind CSS via CDN, pola MVC
(config/, models/, middlewares/, controllers/, routes/, views/, utils/, services/).

## Stack
Express 5, EJS, Sequelize + PostgreSQL, Gemini (@google/generative-ai), Vitest + Supertest.

## Tiga role
- Pelanggan: tanpa login. Hanya halaman `/` dan POST data pesanan awal (nama, WA, paket).
- Pegawai: login (pilih nama+shift, PIN). Akses `/` dan `/pegawai`. Bisa isi berat & ubah status.
- Owner: login (username+password). Akses semua halaman, hapus pesanan, kelola pegawai.

## Aturan wajib
- Semua teks UI berbahasa Indonesia.
- Harga SELALU dihitung di server dari katalog paket (`config/paket.js`), jangan percaya harga dari client.
- Alur status ditentukan paket. Cuci lipat TIDAK punya status "Disetrika". Status hanya boleh maju satu langkah.
- Rahasia (DB, session secret, API key) hanya di `.env`. Jangan pernah commit `.env`.
- Jangan pakai `alert()`; pakai komponen toast.
- Setiap perubahan logika harus ada/diperbarui test-nya. `npm test` harus hijau sebelum selesai.
- Jangan mengerjakan di luar lingkup fase yang diminta. Kalau ada yang ambigu, berhenti dan tanya.

## Identitas visual
Lihat `views/partials/` dan `tailwind.config` di `views/partials/head.ejs` (dibuat di fase 1).