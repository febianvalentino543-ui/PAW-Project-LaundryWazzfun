const sendResponse = require('../utils/response');
const { validasiPesanChat } = require('../utils/validasiPesanChat');

function validateChatInput(req, res, next) {
  const body = req.body || {};
  const message = body.message !== undefined ? body.message : body.pesan;
  const hasil = validasiPesanChat(message);

  if (!hasil.ok) {
    return sendResponse(res, {
      code: 400,
      success: false,
      message: hasil.alasan,
    });
  }

  next();
}

module.exports = validateChatInput;
