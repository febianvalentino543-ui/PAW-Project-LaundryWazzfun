const { isAdmin } = require('../admin');
const pesananService = require('../../services/pesanan.service');

function registerPesananHandler(bot) {
    if (!bot) return;

    bot.onText(/^\/pesanan$/i, async (msg) => {
        const chatId = msg.chat.id;
        if (!isAdmin(chatId)) {
            return;
        }

        try {
            const daftar = await pesananService.getPesananAktif(10);
            const teks = pesananService.formatPesananListText(daftar);
            await bot.sendMessage(chatId, teks);
        } catch (error) {
            console.error('[TELEGRAM BOT] Gagal /pesanan:', error.message);
            await bot.sendMessage(chatId, 'Gagal mengambil data pesanan dari database.');
        }
    });
}

module.exports = registerPesananHandler;
