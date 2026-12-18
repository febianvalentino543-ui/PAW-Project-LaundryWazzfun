const { isAdmin } = require('../admin');

const KNOWN_COMMANDS = ['/start', '/help', '/pesanan', '/cek', '/hariini'];

function registerMessageHandler(bot) {
    if (!bot) return;

    bot.on('message', async (msg) => {
        if (!msg || !msg.text || !msg.chat) return;

        const chatId = msg.chat.id;
        const text = msg.text.trim();
        const adminStatus = isAdmin(chatId) ? 'admin' : 'pelanggan';
        const namaPengirim = msg.from ? (msg.from.first_name || msg.from.username || 'TanpaNama') : 'TanpaNama';

        console.log(`[TELEGRAM CHAT] Pengirim: ${namaPengirim} (${adminStatus}), ChatId: ${chatId}, Teks: ${text}`);

        if (text.startsWith('/')) {
            const cmdPart = text.split(/\s+/)[0].toLowerCase();
            if (!KNOWN_COMMANDS.includes(cmdPart)) {
                await bot.sendMessage(chatId, 'Perintah tidak dikenal. Ketik /start untuk bantuan.');
            }
        }
    });
}

module.exports = registerMessageHandler;
