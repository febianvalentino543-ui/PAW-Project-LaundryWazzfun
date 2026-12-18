const TelegramBot = require('node-telegram-bot-api');

let bot = null;

if (process.env.TELEGRAM_BOT_TOKEN && process.env.NODE_ENV !== 'test') {
    bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: false });
}

module.exports = bot;
