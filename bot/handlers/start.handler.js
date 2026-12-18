const { isAdmin } = require('../admin');

function registerStartHandler(bot) {
    if (!bot) return;

    bot.onText(/^\/(start|help)$/i, async (msg) => {
        const chatId = msg.chat.id;

        if (isAdmin(chatId)) {
            const menuAdmin = [
                'Halo Admin Wazzfun Laundry!',
                '',
                'Daftar Command Admin:',
                '/start atau /help - Menu bantuan ini',
                '/pesanan - Daftar pesanan aktif (maksimal 10)',
                '/cek <nota> - Detail pesanan (contoh: /cek 12 atau /cek WZ-12)',
                '/hariini - Ringkasan pesanan & omzet hari ini'
            ].join('\n');
            await bot.sendMessage(chatId, menuAdmin);
            return;
        }

        const menuPelanggan = [
            'Halo! Selamat datang di Layanan Pelanggan Wazzfun Laundry.',
            '',
            'Untuk menanyakan status pesanan atau informasi laundry, Kakak bisa langsung mengetik pesan di sini.',
            '',
            'Untuk mengecek status cucian, sebutkan Nomor Nota (#WZ-xx) DAN 4 digit terakhir nomor WhatsApp yang digunakan saat memesan.',
            '',
            'Contoh:',
            '"Cek pesanan WZ-12 nomor WA 5678"',
            'atau',
            '"Apakah pesanan nota 12 sudah selesai? WA saya 081234565678"'
        ].join('\n');
        await bot.sendMessage(chatId, menuPelanggan);
    });
}

module.exports = registerStartHandler;
