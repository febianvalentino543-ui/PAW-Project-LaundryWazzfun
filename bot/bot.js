const registerStartHandler = require('./handlers/start.handler');
const registerPesananHandler = require('./handlers/pesanan.handler');
const registerCekHandler = require('./handlers/cek.handler');
const registerHariIniHandler = require('./handlers/hariini.handler');
const registerMessageHandler = require('./handlers/message.handler');
const registerChatHandler = require('./handlers/chat.handler');

let botStarted = false;

function startBot() {
    const bot = require('../config/telegram');
    if (!bot) {
        console.warn('⚠️ [TELEGRAM] Bot Telegram nonaktif (token kosong atau NODE_ENV=test).');
        return;
    }

    if (botStarted) {
        return;
    }
    botStarted = true;

    registerStartHandler(bot);
    registerPesananHandler(bot);
    registerCekHandler(bot);
    registerHariIniHandler(bot);
    registerMessageHandler(bot);
    registerChatHandler(bot);

    bot.on('polling_error', (error) => {
        console.error('[TELEGRAM POLLING ERROR]:', error.message);
    });

    bot.startPolling();
    console.log('🤖 Bot Telegram aktif (long polling) ...');

    /*
    // Contoh blok Webhook (jika beralih ke webhook di production):
    // bot.setWebHook(`${process.env.WEBHOOK_URL}/bot${process.env.TELEGRAM_BOT_TOKEN}`);
    // app.post(`/bot${process.env.TELEGRAM_BOT_TOKEN}`, (req, res) => {
    //     bot.processUpdate(req.body);
    //     res.sendStatus(200);
    // });
    */
}

module.exports = {
    startBot
};
