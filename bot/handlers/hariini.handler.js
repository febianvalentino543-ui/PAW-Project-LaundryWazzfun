const { isAdmin } = require('../admin');
const pesananService = require('../../services/pesanan.service');

function registerHariIniHandler(bot) {
    if (!bot) return;

    bot.onText(/^\/hariini$/i, async (msg) => {
        const chatId = msg.chat.id;
        if (!isAdmin(chatId)) {
            return;
        }

        try {
            const rekap = await pesananService.getPesananHariIni();
            const teks = pesananService.formatRekapHariIniText(rekap);
            await bot.sendMessage(chatId, teks);
        } catch (error) {
            console.error('[TELEGRAM BOT] Gagal /hariini:', error.message);
            await bot.sendMessage(chatId, 'Gagal mengambil rekap statistik hari ini.');
        }
    });
}

module.exports = registerHariIniHandler;
