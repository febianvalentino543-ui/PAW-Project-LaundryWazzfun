# Wazzfun Laundry: Week 7 (Pembuatan Frontend)

**Pertemuan:** 7, Integrasi Frontend, REST API, dan Middleware Logger

## 1. Tujuan Tugas

- Membuat halaman frontend yang dapat diakses melalui browser pada alamat lokal.
- Memastikan halaman tampil dengan benar ketika development server dijalankan.
- Menyiapkan tampilan sederhana yang dapat dikembangkan di tahap selanjutnya.
  
## 2. Teknologi yang Digunakan

| Komponen | Teknologi |
|---|---|
| Backend / Server | Node.js + Express.js |
| View Engine | EJS |
| Styling | Tailwind CSS (CDN) |
| Arsitektur | MVC (Model-View-Controller) |
  
## 3. Struktur Folder

```
Praktikum/
├── config/            # Konfigurasi aplikasi (port, nama toko, koneksi database)
├── controllers/       # Pengatur alur request dan response
├── logs/              # Hasil pencatatan request (logger.md)
├── middlewares/       # Middleware aplikasi (logger)
├── models/            # Model data
├── routes/            # Definisi routing halaman dan endpoint
├── utils/             # Fungsi bantuan
├── views/             # Template EJS dan aset frontend
├── app.js             # Entry point aplikasi
└── package.json       # Informasi project dan dependencies
```
  
## 4. Halaman Frontend

| Halaman | Route | File View | Fungsi |
|---|---|---|---|
| Pelanggan | `/` | `views/Index.ejs` | Beranda, cek status cucian, daftar harga, dan form pesanan baru |
| Portal Pegawai | `/pegawai` | `views/pegawai.ejs` | Memantau dan mengelola pesanan yang masuk |
| Owner Dashboard | `/owner` | `views/owner.ejs` | Ringkasan statistik untuk pemilik usaha |

## 5. Hasil / Screenshot

### Halaman Pelanggan :
![alt text](img/week7/Pelanggan.png)

### Portal Pegawai :
![alt text](img/week7/Pegawai.png)

### Owner Dashboard :
![alt text](img/week7/owner.png)
