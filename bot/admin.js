function getAdminChatId() {
    return process.env.TELEGRAM_CHAT_ID || process.env.ADMIN_TELEGRAM_CHAT_ID || '';
}

function isAdmin(chatId) {
    const adminId = getAdminChatId();
    if (!adminId || !chatId) return false;
    return String(chatId).trim() === String(adminId).trim();
}

module.exports = {
    getAdminChatId,
    isAdmin
};
