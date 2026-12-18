const MAX_LENGTH = 500;

function validasiPesanChat(message) {
    if (!message || typeof message !== 'string' || !message.trim()) {
        return { ok: false, alasan: 'message wajib diisi' };
    }
    if (message.length > MAX_LENGTH) {
        return { ok: false, alasan: `Pesan terlalu panjang, maksimal ${MAX_LENGTH} karakter` };
    }
    return { ok: true, pesan: message.trim() };
}

module.exports = {
    validasiPesanChat,
    MAX_LENGTH
};
