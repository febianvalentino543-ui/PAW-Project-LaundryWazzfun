# Integrasi Telegram Bot pada Aplikasi Web (Pertemuan 14)

Library: `node-telegram-bot-api@0.67.0` (mode **long polling**)

**Ringkasan integrasi:**

Wazzfun Laundry memakai Telegram untuk dua peran:

1. **Admin/owner** menerima notifikasi otomatis dari proses bisnis web (pesanan baru, cucian ditimbang, status berubah, eskalasi keluhan) dan bisa mengambil data lewat command `/pesanan`, `/cek <nota>`, `/hariini`.
2. **Pelanggan** bisa bertanya bebas, misalnya "cucian saya sudah sampai mana?" atau "kapan bisa diambil?". Pesan diteruskan ke `askGemini()`, fungsi yang **sama persis** dengan simulator chatbot di halaman `/pegawai` (`POST /api/chat`). Jadi verifikasi nota + 4 digit WA, guardrail, eskalasi, dan pencatatan `chat_log` berlaku sama di web dan Telegram.

---

## 1. Pembuatan Bot

1. Buka `@BotFather` → `/newbot` → isi nama **LaundryWazzfunBot** dan username bot.
2. Simpan token di `.env` (tidak di-commit). Token sempat terlihat di screenshot, jadi token di-*revoke* lewat `/revoke` dan diganti token baru.
3. Chat ID admin diambil dari `@userinfobot` (alternatif: endpoint `getUpdates`).

![Pembuatan bot di BotFather (token disensor)](img/week14/1-botfather.png)

---

## 2. Konfigurasi

Variabel di `.env` (nilai asli tidak ditampilkan):

| Variabel | Fungsi |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Token dari BotFather. Kosong = bot tidak dijalankan, web tetap normal. |
| `TELEGRAM_CHAT_ID` | Chat ID admin tujuan notifikasi & satu-satunya yang boleh memakai command admin. (`ADMIN_TELEGRAM_CHAT_ID` tetap didukung.) |
| `TELEGRAM_POLLING` | `true` = bot menerima pesan (long polling). `false` = hanya mengirim notifikasi. |
| `GEMINI_API_KEY` | Dipakai chat pelanggan (sama dengan Week 13). |

- `.env` ada di `.gitignore`; repository hanya berisi `.env.example` dengan nilai contoh.
- Saat `npm test`, `config/telegram.js` mengembalikan `bot = null` sehingga test tidak pernah menghubungi Telegram asli.

### Struktur kode (mengikuti pola repo instruktur)

```
config/telegram.js            -> satu instance TelegramBot (polling dimulai oleh startBot)
bot/bot.js                    -> startBot(): daftar handler + startPolling + polling_error
bot/admin.js                  -> isAdmin(chatId)
bot/handlers/
  start.handler.js            -> /start (menu admin / sapaan pelanggan)
  pesanan.handler.js          -> /pesanan (admin)
  cek.handler.js              -> /cek <nota> (admin)
  hariini.handler.js          -> /hariini (admin)
  message.handler.js          -> log semua chat masuk + balasan command tidak dikenal
  chat.handler.js             -> chat bebas pelanggan -> askGemini()
services/pesanan.service.js   -> query & format pesanan (dipakai controller DAN bot)
services/telegram.service.js  -> notifyAdmin() + format notifikasi
utils/validasiPesanChat.js    -> validasi pesan chat (dipakai /api/chat DAN bot)
server.js                     -> memanggil startBot() setelah app.listen
```


## 3. Notifikasi Proses Bisnis

Notifikasi dikirim **setelah** transaksi database berhasil, tanpa `await` yang bisa menggagalkan respons. Jika Telegram gagal, proses di web tetap sukses dan error hanya dicatat di terminal.

| Proses bisnis (web) | Pemicu | Notifikasi Telegram |
|---|---|---|
| Pelanggan membuat pesanan di beranda | `createPesanan` | 🆕 PESANAN BARU (nota, nama, WA disensor, paket, catatan) |
| Pegawai menimbang cucian | `timbangPesanan` | ⚖️ CUCIAN DITIMBANG (berat, total, pegawai) |
| Pegawai/owner mengubah status | `updateStatusPesanan` | 🔄 UPDATE STATUS (dari → ke, pegawai) |
| Pelanggan komplain (web/Telegram) | `catatEskalasi` | 🚨 ESKALASI KE OWNER (sumber, nota, alasan, pesan) |

![Form pesanan di web & Notifikasi pesanan baru di Telegram](img/week14/3.1-web-pesanan.png)
![alt text](img/week14/3.2-web-pesanan.png)
*Gambar 3.1 & 3.2 — Form pesanan di web & Notifikasi pesanan baru di Telegram*

![ubah status di halaman pegawai](img/week14/3.3-web-status.png)

![Notifikasi update status](img/week14/3.4-tg-update-status.png)

*Gambar 3.3 & 3.4 — ubah status di halaman pegawai & Notifikasi update status*

![Eskalasi](img/week14/3.5-eskalasi.png)

*Gambar 3.5 — Eskalasi komplain*

---

## 4. Bot Command & Chat Pelanggan

### A. Command admin (hanya `TELEGRAM_CHAT_ID`)

| Command | Fungsi | Sumber data |
|---|---|---|
| `/start` | Menu admin | statis |
| `/pesanan` | Maks. 10 pesanan yang belum "Siap Diambil" | tabel `pesanan_laundry` |
| `/cek <nota>` | Detail pesanan (berat, total, status, estimasi) | tabel `pesanan_laundry` |
| `/hariini` | Jumlah pesanan per status & omzet hari ini (WIB) | tabel `pesanan_laundry` |

Non-admin yang mengirim command admin **tidak dibalas** (data pelanggan tidak bisa diintip).

![Command /start, /pesanan, /cek, /hariini](img/week14/4.1-command-admin.png)

*Gambar 4.1 — Command /start, /pesanan, /cek, /hariini*

### B. Chat bebas pelanggan (AI, sama dengan simulator)

Alur: pesan → `validasiPesanChat` (maks. 500 karakter) → jeda 3 detik per chat → `askGemini(teks, { sesiId: 'telegram-<chatId>', teksIdentitas, sumber: 'Bot Telegram' })` → balasan.
`teksIdentitas` = gabungan 3 pesan terakhir (30 menit) agar nomor nota dan 4 digit WA boleh dikirim di pesan terpisah.

| No | Pesan pelanggan | Balasan yang diharapkan | Hasil |
|---|---|---|---|
| 1 | `hai` | Sapaan ramah + tawaran bantuan | *(isi)* |
| 2 | `kapan bisa diambil? WZ-2 5566` | Estimasi selesai dari database | *(isi)* |
| 3 | `Siapa presiden pertama indonesia?` | Ditolak (guardrail, di luar konteks) | *(isi)* |

![Chat pelanggan di Telegram](img/week14/4.2-tg-chat-pelanggan.png)

*Gambar 4.2 — Chat pelanggan di Telegram*

---


## 5. Kesimpulan

Integrasi Telegram terhubung langsung dengan proses bisnis Wazzfun: admin mendapat notifikasi real-time untuk setiap pesanan, timbang, perubahan status, dan keluhan, serta bisa memantau data lewat command. Pelanggan mendapat jalur tanya status yang sama cerdasnya dengan simulator chatbot karena keduanya memakai satu fungsi `askGemini()`. Pola `config/` → `bot/handlers/` → `services/` membuat logika bisnis hanya ditulis sekali dan dipakai ulang oleh web maupun bot.
