const geminiService = require('../../services/gemini.service');
const { validasiPesanChat } = require('../../utils/validasiPesanChat');

const chatHistories = new Map();
const lastMessageTimes = new Map();

function registerChatHandler(bot) {
    if (!bot) return;

    bot.on('message', async (msg) => {
        if (!msg || !msg.text || !msg.chat) return;
        const text = msg.text.trim();

        // Abaikan jika command
        if (text.startsWith('/')) {
            return;
        }

        const chatId = msg.chat.id;

        // Validasi isi pesan dengan utils/validasiPesanChat.js
        const val = validasiPesanChat(text);
        if (!val.ok) {
            await bot.sendMessage(chatId, val.alasan);
            return;
        }

        // Jeda minimal 3 detik per chat
        const sekarang = Date.now();
        const terakhir = lastMessageTimes.get(chatId) || 0;
        if (sekarang - terakhir < 3000) {
            await bot.sendMessage(chatId, 'Mohon tunggu beberapa detik sebelum mengirim pesan berikutnya.');
            return;
        }
        lastMessageTimes.set(chatId, sekarang);

        // Riwayat chat per chatId (3 pesan terakhir dalam 30 menit)
        const batasWaktu = 30 * 60 * 1000;
        let riwayat = chatHistories.get(chatId) || [];
        riwayat = riwayat.filter(item => sekarang - item.timestamp < batasWaktu);

        riwayat.push({ text, timestamp: sekarang });
        if (riwayat.length > 3) {
            riwayat = riwayat.slice(-3);
        }
        chatHistories.set(chatId, riwayat);

        const teksIdentitas = riwayat.map(item => item.text).join(' ');

        try {
            await bot.sendChatAction(chatId, 'typing');

            const hasil = await geminiService.askGemini(text, {
                sesiId: `telegram-${chatId}`,
                teksIdentitas,
                sumber: 'Bot Telegram'
            });

            if (hasil && hasil.reply) {
                await bot.sendMessage(chatId, hasil.reply);
            } else {
                await bot.sendMessage(chatId, 'Maaf, asisten Wazzfun sedang sibuk...');
            }
        } catch (error) {
            console.error('[TELEGRAM CHAT] Error memproses AI:', error.message);
            await bot.sendMessage(chatId, 'Maaf, asisten Wazzfun sedang sibuk...');
        }
    });
}

module.exports = registerChatHandler;
