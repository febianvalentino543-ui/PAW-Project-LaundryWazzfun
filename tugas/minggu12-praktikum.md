# Laporan Pengujian Keamanan Aplikasi — Week 12

> Selama pengujian tidak ada kode yang diubah. Temuan yang perlu diperbaiki dicatat di bagian 7, dan perbaikannya dikerjakan setelah pengujian selesai.
 
<!-- CATATAN UNTUK FEBIAN: semua baris "CEK" seperti ini tidak tampil di preview.
     Cocokkan isinya dengan screenshot kamu, ubah kalau hasilnya berbeda, lalu hapus komentarnya. -->
 
---
 
## Ringkasan Hasil
 
| No | Pengujian | Halaman / Endpoint | Status |
|----|-----------|--------------------|--------|
| 1 | Validasi input server-side | Form pesanan `/`, `POST /api/pesanan`, `/login` | Aman |
| 2 | Sanitasi input | `POST /api/pesanan` | Aman (trim + normalisasi WA, HTML disimpan apa adanya) |
| 3 | HTML escaping | Beranda bagian Kasir vs `/pegawai` | Beranda aman, `/pegawai` rentan |
| 4 | SQL injection | Login owner, login pegawai, chat AI | Aman |
| 5 | XSS | `/login?next=`, simulasi chat AI | Aman |
| 6 | Brute force login | `POST /login` | Aman (rate limit aktif) |
 
---
 
## 1. Validasi Input Server-Side
 
![Nama, nomor, dan paket kosong](bukti/pertemuan12/1.1-validasi.png)
*Gambar 1.1 — Form pesanan dikirim dengan nama, nomor WhatsApp, dan paket kosong.*
 
![Nama kosong, PIN melebihi batas](bukti/pertemuan12/1.2-validasi.png)
*Gambar 1.2 — Input kosong dan PIN melebihi batas tetap ditolak.*
 
![Nama dan password kosong](bukti/pertemuan12/1.3-validasi.png)
*Gambar 1.3 — Login dikirim dengan username dan password kosong.*
 
**Analisis singkat:**  
**Payload:** field kosong (`customerName: ''`, `phone: ''`, tanpa `kodePaket`), PIN yang melebihi batas, serta username dan password owner kosong. Validasi frontend dilewati dengan mengirim request langsung lewat DevTools Console (`fetch`) atau dengan menghapus atribut `required`/`maxlength` lewat tab Elements.  
**Hasil:** server membalas HTTP 400 dengan pesan yang jelas, misalnya "Nama pelanggan minimal 3 karakter (sekarang 0).", "Nomor WhatsApp wajib diisi.", "Paket tidak dikenal. Pilih salah satu: ...", dan "Username dan password owner wajib diisi." Data yang ditolak tidak muncul di daftar pesanan.  
<!-- CEK: pastikan pesan di atas sama dengan yang terlihat di Gambar 1.1–1.3. Untuk 1.2, tulis pesan PIN persis seperti di screenshot (kemungkinan "PIN salah. Silakan coba lagi." atau "Pilih nama pegawai dan masukkan PIN 4-6 digit."). -->
**Kesimpulan:** **Aman.**  
**Alasan:** validasi dijalankan di server, bukan hanya di HTML. Panjang nama (3–100), catatan (maks. 500), dan kode paket dicek di `controllers/laundryController.js`. Format nomor WhatsApp dicek di `utils/whatsapp.js` (hanya angka, 10–15 digit, awalan Indonesia). Berat cucian dicek di `services/harga.js` (0,1–100 kg, maks. 2 angka di belakang koma). Field login dicek di `controllers/authController.js`. Harga juga selalu dihitung server dari `config/paket.js`, sehingga harga yang dikirim dari client diabaikan.
 
---
 
## 2. Sanitasi Input
 
**Payload:**
```json
{
  "customerName": "     Bagus     ",
  "phone": " 0812-3456-7890 ",
  "kodePaket": "REG_LIPAT",
  "catatan": "   <b>tes</b>   "
}
```
 
![Payload sebelum sanitasi](bukti/pertemuan12/2.1-sanitasi.png)
*Gambar 2.1 — Tab Payload di DevTools Network: data sebelum diproses server.*
 
![Response sesudah sanitasi](bukti/pertemuan12/2.2-sanitasi.png)
*Gambar 2.2 — Tab Preview/Response: data sesudah diproses dan disimpan server.*
 
| Field | Sebelum sanitasi | Sesudah sanitasi | Keterangan |
|-------|------------------|------------------|------------|
| customerName | `"     Bagus     "` | `"Bagus"` | Spasi depan dan belakang dibuang |
| phone | `" 0812-3456-7890 "` | `"6281234567890"` | Spasi dan strip dibuang, awalan 0 diubah menjadi 62 |
| catatan | `"   <b>tes</b>   "` | `"<b>tes</b>"` | Spasi dibuang, tag HTML tidak diubah |
 
<!-- CEK: samakan kolom "Sesudah" dengan Gambar 2.2. Kalau kamu memakai nomor 0833-4455-6677, hasilnya "6283344556677". -->
 
**Analisis singkat:**  
**Apakah spasi dihilangkan?** Ya. Server menjalankan `trim()` pada nama dan catatan di `controllers/laundryController.js`, sehingga spasi tambahan di awal dan akhir hilang.  
**Bagaimana markup HTML ditangani?** Tag `<b>tes</b>` disimpan apa adanya, tidak dihapus dan tidak di-escape saat masuk. Aplikasi memakai strategi "simpan data asli, escape saat ditampilkan". Saat ditampilkan di bagian Kasir, catatan muncul sebagai teks `<b>tes</b>`, tidak menjadi tebal.  
**Apakah makna input tetap?** Ya. "Bagus" tetap "Bagus", dan nomor WhatsApp hanya diubah ke format standar `62xxx` yang dibutuhkan untuk mengirim notifikasi WhatsApp.  
**Kesimpulan:** **Aman**, dan sanitasi sesuai kebutuhan aplikasi. Konsekuensinya, setiap tempat yang menampilkan data wajib melakukan escaping. Bagian 3 menunjukkan satu tempat yang belum melakukannya.
 
---
 
## 3. HTML Escaping (`<%= %>` vs `<%- %>`)
 
**Payload** (diisi sebagai nama pelanggan di form beranda):
```html
<b>cahApik</b>
<img src=x onerror=alert(1)>
</script><img src=x onerror=alert('XSS-pegawai')>
```
 
![Beranda auto-escape](bukti/pertemuan12/3.1-escaping.png)
*Gambar 3.1 — Bagian Kasir di beranda menampilkan payload sebagai teks biasa.*
 
![View source pegawai](bukti/pertemuan12/3.2-escaping.png)
*Gambar 3.2 — View Source halaman `/pegawai`: data pesanan dicetak mentah di dalam tag `<script>`.*
 
| Lokasi | Kode EJS | Hasil |
|--------|----------|-------|
| Beranda, bagian Kasir | `<%= item.customerName %>` (`views/Index.ejs`) | Semua payload tampil sebagai teks, tidak ada alert |
| Halaman `/pegawai` | `var daftarPesanan = <%- JSON.stringify(pesanan) %>;` (`views/pegawai.ejs`) | Payload `</script>...` memutus tag script dan menjalankan `alert('XSS-pegawai')` |
 
<!-- CEK: apakah alert 'XSS-pegawai' benar muncul saat membuka /pegawai? Kalau tidak muncul, ubah baris kedua tabel dan kesimpulan di bawah menjadi "tidak ada alert". Kalau muncul, sebaiknya tambahkan screenshot alert-nya sebagai 3.3-escaping.png. -->
 
**Analisis singkat:**  
**Apakah `<b>` tampil sebagai teks atau tebal?** Di beranda, `<b>cahApik</b>` tampil sebagai teks apa adanya, tidak tebal, karena `<%= %>` mengubah `<` menjadi `&lt;` dan `>` menjadi `&gt;`.  
**Apakah elemen gambar diproses?** Di beranda tidak, karena `<img ...>` hanya tampil sebagai teks. Di `/pegawai`, payload biasa juga tidak diproses, karena berada di dalam string JavaScript dan kartu pesanan diisi dengan `textContent`. Namun payload yang diawali `</script>` membuat browser mengira script sudah selesai, sehingga `<img onerror>` setelahnya dibaca sebagai HTML dan dijalankan.  
**Perbedaan `<%= %>` dan `<%- %>`:** `<%= %>` meng-escape karakter HTML sehingga hasilnya aman sebagai teks. `<%- %>` mencetak nilai mentah tanpa escape, sehingga browser memprosesnya sebagai HTML atau script. `JSON.stringify` tidak meng-escape `</script>`, jadi memakai `<%- %>` di dalam tag `<script>` tetap berbahaya.  
**Mengapa input pengguna sebaiknya auto-escape:** satu tempat yang lupa di-escape sudah cukup bagi penyerang untuk menjalankan script di browser korban. Pada kasus ini, cukup dengan mengisi form publik, script penyerang akan berjalan di browser pegawai yang membuka `/pegawai` (stored XSS).
 
---
 
## 4. SQL Injection
 
**Payload:** `' OR '1'='1`
 
Catatan: aplikasi tidak memiliki halaman pencarian yang melakukan query ke database. Kolom "Cari pesanan" di `/pegawai` hanya menyaring data yang sudah ada di browser. Karena itu pengujian dilakukan pada form login dan chat AI.
 
![Login owner](bukti/pertemuan12/4.1-sql%20injection.png)
*Gambar 4.1 — Login owner dengan username dan password `' OR '1'='1`.*
 
![Login pegawai](bukti/pertemuan12/4.2-sql%20injection.png)
*Gambar 4.2 — Login pegawai dengan ID pegawai yang diubah menjadi payload lewat tab Elements.*
 
![AI Chatbot](bukti/pertemuan12/4.3-sql%20injection.png)
*Gambar 4.3 — Payload dikirim melalui simulasi chat AI.*
 
| Titik uji | Input | Hasil | Status |
|-----------|-------|-------|--------|
| Login owner | username dan password `' OR '1'='1` | Ditolak: "Username atau password owner salah." | Aman |
| Login pegawai | `pegawaiId` = `1' OR '1'='1` | Tidak berhasil masuk, muncul "Terjadi kesalahan pada server." | Aman |
| Chat AI | `WZ-1' OR '1'='1` | Bot tidak membocorkan data pesanan dan meminta verifikasi | Aman |
 
<!-- CEK: samakan kolom "Hasil" dengan Gambar 4.1–4.3, terutama pesan login pegawai dan balasan chatbot. -->
 
**Analisis singkat:**  
**Apakah payload memengaruhi hasil?** Tidak. Login tetap gagal dan tidak ada data yang bocor. Pada login pegawai, PostgreSQL mencoba membaca seluruh teks `1' OR '1'='1` sebagai satu angka ID lalu gagal (`invalid input syntax for type integer`). Ini membuktikan payload diperlakukan sebagai data, bukan sebagai perintah SQL.  
**Apakah backend memakai parameterized query?** Ya. Semua akses database melalui Sequelize, yang mengirim nilai secara terpisah dari perintah SQL. Contoh dari `controllers/authController.js`:
```js
const user = await User.findOne({
    where: { username: username.trim(), role: 'owner', aktif: true }
});
```
Chat AI juga tidak memakai input sebagai SQL. `services/gemini.service.js` mengambil nomor nota dengan regex, lalu mencocokkannya di JavaScript.  
**Perbandingan dengan kode rentan:** pada repo referensi, query dibuat dengan menyambung string, misalnya `` `SELECT * FROM products WHERE name ILIKE '%${q}%'` ``. Dengan cara itu, payload `' OR '1'='1` mengubah kondisi WHERE menjadi selalu benar sehingga semua data tampil. Wazzfun tidak memiliki pola seperti itu. `sequelize.query` mentah hanya ada di `scripts/seed.js` dan `scripts/migrations/`, yang tidak menerima input pengguna.  
**Catatan:** login pegawai membalas error 500, bukan 400. Ini bukan celah SQL injection, tetapi tanda bahwa ID belum divalidasi sebagai angka sebelum menyentuh database (lihat bagian 7.2).
 
---
 
## 5. XSS (Cross-Site Scripting)
 
**Payload:** `<script>alert('XSS dari ' + document.cookie)</script>`  
**Payload reflected:** `http://localhost:3000/login?next="><script>alert(4)</script>`
 
![Login next](bukti/pertemuan12/5.1-xss.png)
*Gambar 5.1 — Payload XSS dikirim lewat parameter `next` di halaman login.*
 
<!-- CEK: kalau 5.1 sebenarnya screenshot chat AI, ubah keterangan gambar di atas. Kalau punya screenshot chat AI juga, tambahkan sebagai 5.2-xss.png. -->
 
**Analisis singkat:**  
**Apakah script dijalankan?** Tidak. Di halaman login, nilai `next` ditulis ke input tersembunyi dengan `<%= %>`, sehingga `"><script>` berubah menjadi `&quot;&gt;&lt;script&gt;` dan tidak ada alert. Di simulasi chat AI, payload tampil sebagai teks di gelembung chat.  
**Escaping/sanitasi yang dipakai:** pesan pengguna dan balasan AI ditampilkan dengan `textContent` (fungsi `gelembung` di `views/pegawai.ejs`), bukan `innerHTML`, sehingga browser tidak memprosesnya sebagai HTML. Pesan chat yang tersimpan dan tampil di dashboard owner memakai `<%= item.pesanUser %>`.  
**Output AI aman?** Ya. Balasan Gemini melewati fungsi `gelembung` yang sama, sehingga walaupun AI membalas dengan tag HTML, hasilnya hanya tampil sebagai teks.  
**Ada CSP?** Tidak. Response header tidak memuat `Content-Security-Policy`. Ini lapisan perlindungan tambahan yang belum ada.  
**Cookie `httpOnly`?** Ya. Cookie session diset `httpOnly: true` di `middlewares/session.js`, sehingga `document.cookie` tidak bisa membaca `connect.sid`. Jika suatu saat ada XSS (seperti di bagian 3), script tetap tidak bisa mencuri cookie login.  
**Kesimpulan:** **Aman** untuk chat AI dan halaman login. Celah XSS yang ditemukan hanya di `/pegawai` (bagian 3).
 
---
 
## 6. Pengujian Tambahan: Brute Force Login
 
**Mekanisme:** `express-rate-limit` di `controllers/authController.js`, maksimal 5 percobaan gagal per 10 menit per IP.
 
![Percobaan ke-6 diblokir](bukti/pertemuan12/6.1-rate%20limit.png)
*Gambar 6.1 — Setelah 5 kali gagal login, percobaan berikutnya diblokir dengan HTTP 429.*
 
| Percobaan ke- | Cara | Status HTTP | Pesan |
|---------------|------|-------------|-------|
| 1–5 | Password/PIN salah | 400 | "Username atau password owner salah." / "PIN salah. Silakan coba lagi." |
| 6 dan seterusnya | Password/PIN salah | 429 | "Terlalu banyak percobaan login yang gagal. Silakan coba lagi setelah 10 menit." |
 
<!-- CEK: samakan dengan Gambar 6.1. Kalau kamu juga mencoba password BENAR setelah diblokir, tambahkan baris: "7 | password benar | 429 | tetap diblokir". -->
 
**Analisis singkat:** brute force dilakukan dengan mengirim login salah berulang kali, termasuk menekan refresh setelah submit (browser mengirim ulang form yang sama). Lima percobaan pertama ditolak biasa, lalu percobaan keenam diblokir selama 10 menit. 
**Kesimpulan:** **Aman.**
 
---
 
## 7. Analisis Hasil Pengujian
 
### 7.1 Input yang berhasil ditolak atau diproses dengan aman
- Field kosong, nama terlalu pendek/panjang, nomor WhatsApp tidak valid, paket palsu, dan berat di luar batas ditolak server dengan HTTP 400, walaupun validasi frontend dilewati.
- Harga dan berat yang dikirim dari client diabaikan. Harga selalu dihitung server dari katalog paket.
- Spasi tambahan dibuang (`trim`) dan nomor WhatsApp dinormalisasi ke format `62xxx` tanpa mengubah makna data.
- Payload HTML di beranda (bagian Kasir), halaman login, dan chat AI tampil sebagai teks karena memakai `<%= %>` atau `textContent`.
- Payload SQL injection `' OR '1'='1` tidak bisa menembus login karena Sequelize memakai parameterized query.
- Brute force login dihentikan oleh rate limit setelah 5 percobaan gagal.
 
### 7.2 Bagian yang masih berpotensi rentan
| Temuan | Tingkat | Penyebab | Perlindungan yang perlu ditambahkan |
|--------|---------|----------|-------------------------------------|
| Stored XSS lewat nama/catatan pelanggan di `/pegawai` | Tinggi | `<%- JSON.stringify(pesanan) %>` di dalam `<script>` tidak meng-escape `</script>` | Escape karakter `<` menjadi `<` saat mencetak JSON ke dalam script, atau muat data lewat `fetch('/api/pesanan')` |
| Detail pesanan publik bisa ditebak | Sedang | `GET /api/pesanan/:id` bisa diakses tanpa login dan menampilkan nama serta nomor WA | Wajibkan login staf, atau verifikasi nota + 4 digit nomor WA seperti di chat |
| ID tidak divalidasi sebagai angka | Rendah | `getPesananById`, `deletePesanan`, dan login pegawai belum memakai `parseId`, sehingga input aneh menghasilkan error 500 | Tolak dengan HTTP 400 sebelum query ke database |
| Tidak ada Content-Security-Policy | Rendah | Header keamanan belum dipasang | Pasang `helmet` dengan CSP yang mengizinkan CDN Tailwind dan Lucide |
| `/api/chat` tanpa rate limit | Rendah–sedang | Endpoint publik tanpa limiter, kuota Gemini bisa dihabiskan orang lain | Tambahkan `express-rate-limit`, misalnya 20 pesan per menit per IP |
| Rate limit login per IP dan disimpan di memori | Rendah | Konfigurasi bawaan `express-rate-limit` | Untuk produksi: gunakan store persisten dan batas per akun |
 
### 7.3 Mekanisme perlindungan yang sudah digunakan
- Validasi server-side manual di controller, utils, dan service.
- Sanitasi `trim()` dan normalisasi nomor WhatsApp.
- Auto-escape EJS `<%= %>` dan `textContent` di JavaScript.
- Parameterized query melalui Sequelize ORM.
- Cookie session `httpOnly` dan `sameSite: 'lax'`.
- Rate limit login dengan `express-rate-limit`.
- Password dan PIN disimpan sebagai hash `bcrypt`.
 
---
 
## 8. Perbaikan dan Uji Ulang
 
> Diisi setelah perbaikan dikerjakan. Selama sesi pengujian ini tidak ada kode yang diubah.
 
| Temuan | Perbaikan (file + ringkasan) | Hasil uji ulang | Bukti |
|--------|------------------------------|-----------------|-------|
| Stored XSS di `/pegawai` | ... | ... | ... |
 
---
 
## 9. Kesimpulan
 
Dari enam pengujian, aplikasi Wazzfun Laundry sudah aman terhadap input tidak valid, SQL injection, XSS di chat AI dan halaman login, serta brute force login. Satu celah ditemukan: stored XSS di halaman `/pegawai`, karena data pesanan dicetak dengan `<%- %>` di dalam tag `<script>`. Celah ini menunjukkan bahwa strategi "simpan data asli, escape saat ditampilkan" hanya aman jika semua tempat yang menampilkan data benar-benar melakukan escaping.
 