const { isAdmin } = require('../admin');
const pesananService = require('../../services/pesanan.service');

function registerCekHandler(bot) {
    if (!bot) return;

    bot.onText(/^\/cek(?:\s+(.+))?$/i, async (msg, match) => {
        const chatId = msg.chat.id;
        if (!isAdmin(chatId)) {
            return;
        }

        const rawNota = match ? match[1] : null;
        if (!rawNota || !rawNota.trim()) {
            await bot.sendMessage(chatId, 'Format salah. Gunakan: /cek <nota> (contoh: /cek 12 atau /cek WZ-12)');
            return;
        }

        const id = pesananService.parseNota(rawNota);
        if (!id) {
            await bot.sendMessage(chatId, `Pesanan #${rawNota.trim()} tidak ditemukan.`);
            return;
        }

        try {
            const pesanan = await pesananService.getPesananById(id);
            if (!pesanan) {
                await bot.sendMessage(chatId, `Pesanan #WZ-${id} tidak ditemukan.`);
                return;
            }

            const teks = pesananService.formatDetailPesananText(pesanan);
            await bot.sendMessage(chatId, teks);
        } catch (error) {
            console.error('[TELEGRAM BOT] Gagal /cek:', error.message);
            await bot.sendMessage(chatId, 'Gagal memeriksa data pesanan dari database.');
        }
    });
}

module.exports = registerCekHandler;
