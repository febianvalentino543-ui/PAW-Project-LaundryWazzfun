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
| Styling | CSS (`style.css`, `pegawai.css`, `owner.css`) |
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
│   ├── Assets/        #   Gambar (logo.png)
│   ├── css/           #   style.css, pegawai.css, owner.css
│   ├── Index.ejs      #   Halaman Pelanggan (beranda)
│   ├── pegawai.ejs    #   Halaman Portal Pegawai
│   └── owner.ejs      #   Halaman Owner Dashboard
├── app.js             # Entry point aplikasi
└── package.json       # Informasi project dan dependencies
```
 
## 4. Halaman Frontend
 
| Halaman | Route | File View | Fungsi |
|---|---|---|---|
| Pelanggan | `/` | `views/Index.ejs` | Beranda, cek status cucian, daftar harga, dan form pesanan baru |
| Portal Pegawai | `/pegawai` | `views/pegawai.ejs` | Memantau dan mengelola pesanan yang masuk |
| Owner Dashboard | `/owner` | `views/owner.ejs` | Ringkasan statistik untuk pemilik usaha |

 
## 5. Event Handling di Frontend
 
Form pesanan memiliki validasi **real-time** menggunakan JavaScript (`addEventListener`).
 
| Input | Aturan | Event |
|---|---|---|
| Nama pelanggan | Minimal 3 karakter | `input` |
| Nomor WhatsApp | Hanya angka, minimal 10 digit | `input` |
| Pilih paket | Mengambil harga satuan dan menghitung total | `change` |
| Berat / jumlah | Minimal bernilai 1, menghitung total | `input` |
| Submit form | Diblokir jika data belum valid | `submit` |
 
Pesan peringatan tampil di bawah kolom terkait dan border input berubah merah saat data tidak valid. **Estimasi Total Biaya** diperbarui otomatis setiap paket atau berat berubah.

 
## 6. Hasil / Screenshot
 
### Halaman Pelanggan :
<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/542bcf61-d11b-445b-b7b1-62c2d4c7b574" />

### Portal Pegawai :
<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/2eee891a-8c0d-46e2-911e-96898017bcd0" />


### Owner Dashboard :
<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/301ea0fe-c221-4f78-a32a-072a4a124731" />

# Wazzfun Laundry: Week 8 (Integrasi Database Connection)

## 1. Pengujian CRUD dengan Postman
 
Endpoint REST API diuji menggunakan **Postman** untuk memastikan setiap operasi CRUD benar-benar memengaruhi data di database PostgreSQL. Resource yang dipakai adalah **`pesanan`** (tema laundry), sebagai pengganti contoh `produk` pada soal.
 
### 1.1 Persiapan
 
1. Jalankan server: `node app.js`. Pastikan terminal menampilkan koneksi database berhasil.
2. Buka Postman, lalu buat **Collection** baru bernama `Wazzfun Laundry API`.
3. Buat variabel collection `baseUrl` dengan nilai `http://localhost:3000`, supaya URL pada tiap request cukup ditulis `{{baseUrl}}/api/pesanan`.
4. Untuk request **POST** dan **PUT**, pilih tab **Body**, lalu **raw**, lalu **JSON**. Postman akan menambahkan header `Content-Type: application/json` secara otomatis.
   
### 1.2 Daftar Endpoint
 
| Operasi | Method | URL | Body | Keterangan |
|---|---|---|---|---|
| Create | `POST` | `/api/pesanan` | JSON | Menambah pesanan baru |
| Read (semua) | `GET` | `/api/pesanan` | - | Mengambil seluruh pesanan |
| Read (detail) | `GET` | `/api/pesanan/:id` | - | Mengambil satu pesanan berdasarkan ID |
| Update | `PUT` | `/api/pesanan/:id/status` | JSON | Memperbarui status pesanan |
| Delete | `DELETE` | `/api/pesanan/:id` | - | Menghapus pesanan berdasarkan ID |
 

### 1.3 Verifikasi di Database (pgAdmin)
 
Setelah tiap operasi, pastikan perubahannya benar-benar tersimpan di database:
 
```sql
SELECT * FROM pesanan_laundry ORDER BY id DESC;
```
 
| Setelah operasi | Yang harus terlihat di pgAdmin |
|---|---|
| POST | Baris baru muncul |
| PUT | Nilai kolom `status` berubah |
| DELETE | Baris hilang |
 
### 1.4 Hasil Pengujian

#### GET semua :
<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/65477240-d903-4db9-9a6b-b7e8b1a31d05" />

#### POST pesanan :
<img width="3000" height="1874" alt="image" src="https://github.com/user-attachments/assets/65717b8f-9dd4-49a8-a19b-4f4fe902f2a4" />

<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/dc4b7d6e-f4bb-41e0-b41f-73cda54fac2c" />

#### DELETE pesanan :
<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/02fd2893-64b4-4d52-8433-bea586cf13f2" />

<img width="3000" height="1876" alt="image" src="https://github.com/user-attachments/assets/cfcd033b-306e-466c-a909-9535cbab5ecb" />

# Wazzfun Laundry: Week 9 (Integrasi Generative AI)
  
### ✨ Fitur AI
- **Chatbot "Wazzfun CS Bot"** pada halaman Portal Pegawai (`/pegawai`).
- **Context-based response**: jawaban hanya berdasarkan data pesanan pada aplikasi (nama pelanggan, nomor nota, status, paket, berat).
- **Guardrail**: pertanyaan di luar konteks (misalnya "buatkan kode program untuk membuat game") ditolak dengan sopan dan pengguna diarahkan kembali ke topik layanan laundry.
- **Validasi input** di backend: pesan kosong dan batas panjang pesan.
- **Penanganan error**: kegagalan API Gemini, respons kosong, dan koneksi gagal ditampilkan sebagai pesan yang ramah di frontend.
- **Indikator loading** saat AI memproses pertanyaan.
- **Responsif** untuk desktop dan mobile.
 
### 💬 Implementasi Frontend

- Komponen chatbot ditampilkan di samping daftar pengerjaan pada halaman Portal Pegawai.
- Input pesan dan tombol kirim, dengan tampilan bubble chat untuk pesan pengguna dan balasan AI.
- Menggunakan **Fetch API** untuk memanggil `POST /api/chat`.
- Menampilkan indikator loading saat menunggu respons.
- Menampilkan pesan error jika request gagal atau layanan Gemini tidak tersedia.

### 🔒 Keamanan
 
- API Key Gemini hanya berada di `.env` dan dibaca oleh backend.
- `.env` **tidak boleh** diunggah ke repository publik.
- Jika API Key sempat ter-commit, segera buat ulang (regenerate) key di Google AI Studio.

### Hasil Pengujian
<img width="3000" height="1780" alt="image" src="https://github.com/user-attachments/assets/93a38f53-808f-4982-a189-864bbde093d8" />

# Wazzfun Laundry: Week 11 Unit Testing dan Integration Testing
 
## 1. Tujuan Tugas
- Menambahkan **pengujian otomatis** pada backend Wazzfun Laundry yang sudah dikembangkan sejak Week 7.
- Menguji fungsi/komponen secara terpisah melalui **unit testing**.
- Menguji alur antarkomponen (route → middleware → controller → service/model → response) melalui **integration testing**.
- Mengukur seberapa banyak kode yang sudah teruji melalui **code coverage**.
  
## 2. Teknologi yang Digunakan
| Tools | Kegunaan |
|---|---|
| **Vitest** | Test runner, assertion (`expect`), dan mocking (`vi.fn`, `vi.spyOn`) |
| **Supertest** | Mengirim HTTP request ke aplikasi Express tanpa menjalankan server |
| **@vitest/coverage-v8** | Mengukur code coverage (Statements, Branches, Functions, Lines) |
 
Instalasi:
```bash
npm install --save-dev vitest supertest @vitest/coverage-v8
```
 
## 3. Strategi Pengujian (Tanpa Database & API Asli)
Pengujian hanya dilakukan pada sisi **backend**, dan **tidak menyentuh database PostgreSQL maupun API Gemini yang asli**:
 
- **Database di-mock**: method model Sequelize `Pesanan` (`findAll`, `findByPk`, `create`, `count`) diganti dengan `vi.spyOn(...).mockResolvedValue(...)`, sehingga data pesanan asli tidak berubah dan PostgreSQL tidak perlu menyala.
- **Gemini di-mock**: `genAI.getGenerativeModel` diganti dengan fungsi palsu sehingga tidak membutuhkan internet, kuota, maupun API key asli.
- **Kode aplikasi tidak diubah**: karena `app.js` langsung menjalankan `app.listen()` dan `sequelize.sync()`, integration test memakai `Tests/setup/testApp.js`, yaitu app Express dengan konfigurasi yang sama (view engine, parser, static, routes) tetapi tanpa membuka port. Route, controller, middleware, dan view yang diuji tetap kode asli aplikasi.
- **Data contoh** disimpan di `Tests/fixtures/pesanan.js` mengikuti kolom model `Pesanan` (`customerName`, `phone`, `service`, `weightQty`, `totalHarga`, `status`, `catatan`).

## 4. Unit Testing
Unit test menguji satu fungsi secara terpisah. Objek `req`/`res` dibuat tiruan (`vi.fn()`), lalu dicek status dan isi response-nya.
 
| File | Yang Diuji | Jumlah Test |
|---|---|---|
| `laundryController.test.js` | Ambil semua/detail pesanan, validasi nama (min. 3 karakter), nomor WhatsApp (min. 10 digit), berat (min. 1), kelengkapan data, simpan pesanan dengan status awal **Diterima**, update status (termasuk notifikasi WA saat **Siap Diambil**), hapus pesanan, serta respons 404 dan 500 | 22 |
| `gemini.service.test.js` | Pencarian pesanan berdasarkan nomor HP (`+62`/`62`/`08` dianggap sama), nomor nota (`WZ-2`), dan nama pelanggan; isi system instruction; perpindahan ke **model cadangan** saat model utama overload; tidak berpindah model jika masalahnya API key | 12 |
| `chat.controller.test.js` | Balasan AI berhasil dan pemetaan error: timeout → 504, kuota habis → 429, overload → 503, API key/model tidak ditemukan/lainnya → 500 | 8 |
| `apiController.test.js` | Endpoint status aplikasi dan data pesanan dari `LaundryModel` | 2 |
| `laundryModel.test.js` | `getAll()` dan `updateStatus()` untuk id nota yang ada/tidak ada | 3 |
| `validateChatInput.middleware.test.js` | Menolak pesan kosong & lebih dari 500 karakter, meneruskan pesan valid | 3 |
| `logger.middleware.test.js` | Mencatat method & URL ke `logs/logger.md`, tetap lanjut walau gagal menulis log | 2 |
| `response.test.js` | Format response default dan custom | 2 |


## 5. Integration Testing
Integration test mengirim HTTP request sungguhan ke aplikasi menggunakan Supertest, sehingga route, middleware, controller, service, model, dan view diuji bersama-sama.
 
| File | Skenario | Alur yang Diuji |
|---|---|---|
| `pesanan.test.js` | GET semua & detail pesanan, POST pesanan baru (201), POST data tidak valid (400 & tidak tersimpan), PUT status, DELETE, 404, dan 500 saat database error | Request → `routes/index.js` → `laundryController` → model `Pesanan` → JSON response |
| `chat.test.js` | Pesan kosong & terlalu panjang ditolak sebelum sampai ke Gemini (400), balasan AI berisi data pesanan dari database (200), kuota Gemini habis (429) | Request → `validateChatInput` → `chat.controller` → `gemini.service` → response |
| `pages.test.js` | Halaman beranda, Portal Pegawai menampilkan pesanan, Dashboard Owner menampilkan total pesanan, halaman tetap tampil saat database error, dan `GET /api/status` | Request → route → model → render EJS → HTML |

 
## 6. Code Coverage
Konfigurasi coverage berada di `vitest.config.js`. Folder yang dihitung adalah `config`, `controllers`, `middlewares`, `models`, `routes`, `services`, dan `utils`. File `app.js` tidak dihitung karena hanya berisi start-up server (`app.listen` dan `sequelize.sync`).

 
## 7. Cara Menjalankan Pengujian
```bash
npm run test                # menjalankan seluruh test
npm run test:unit           # hanya unit test
npm run test:integration    # hanya integration test
npm run test:coverage       # test + laporan coverage (HTML tersimpan di folder coverage/)
```
 
## 8. Hasil Pengujian
 
### Unit Testing :
<img width="1820" height="1310" alt="image" src="https://github.com/user-attachments/assets/eac11182-ff0b-4761-a904-f3551d5c0f30" />

 
### Integration Testing :
<img width="1882" height="1402" alt="image" src="https://github.com/user-attachments/assets/73235d61-4af6-448c-a9a3-dd721f483c45" />

 
### Code Coverage :
<img width="978" height="1782" alt="image" src="https://github.com/user-attachments/assets/b6c242cb-5378-4b5f-a14c-6b4b52e609be" />

 
